// Side panel: summary of the current selection, or the profile of one ejido.

const TYPES = [
  { key: "común", label: "Common", color: "#2e7d4f" },
  { key: "mixto", label: "Mixed", color: "#d9b26f" },
  { key: "parcelado", label: "Parcelled", color: "#8c4a2f" }
];
const typeColor = Object.fromEntries(TYPES.map(t => [t.key, t.color]));
const typeLabel = Object.fromEntries(TYPES.map(t => [t.key, t.label]));

const COVERS = [
  { key: "cob_bosque", label: "Forest" },
  { key: "cob_matorral", label: "Shrubland" },
  { key: "cob_pastizal", label: "Grassland / savanna" },
  { key: "cob_cultivo", label: "Cropland" },
  { key: "cob_urbano", label: "Urban" },
  { key: "cob_agua", label: "Water / wetland" }
];

const PANEL_WIDTH = 340;
const fmt = d3.format(",.0f");
const pct = d3.format(".0%");

// Share of ejidos of each type.
function typeShares(rows) {
  return TYPES.map(t => rows.filter(r => r.type === t.key).length / (rows.length || 1));
}

// Land cover shares, weighted by each ejido's classified area.
function coverShares(rows) {
  const total = d3.sum(rows, r => r.cob_area_ha) || 1;
  return COVERS.map(c => d3.sum(rows, r => r[c.key] * r.cob_area_ha) / total);
}

// Horizontal bars of shares in [0, 1]; `ref` (optional) adds a reference tick.
// With `value2` (compare mode) each row has two bars: solid = first place, light = second.
function bars(container, items) {
  const paired = items[0].value2 != null;
  const rowH = paired ? 28 : 20, barH = paired ? 9 : 12, labelW = 120, valueW = 40;
  const series = paired ? [{ key: "value", y: 4, opacity: 1 }, { key: "value2", y: 15, opacity: 0.45 }]
                        : [{ key: "value", y: 4, opacity: 1 }];
  const x = d3.scaleLinear([0, 1], [labelW, PANEL_WIDTH - valueW]);
  const svg = container.append("svg")
    .attr("width", PANEL_WIDTH).attr("height", items.length * rowH);
  const g = svg.selectAll("g").data(items).join("g")
    .attr("transform", (d, i) => `translate(0,${i * rowH})`);
  g.append("text").attr("y", paired ? 18 : 14).text(d => d.label);
  series.forEach(s => {
    g.append("rect").attr("class", "track")
      .attr("x", x(0)).attr("y", s.y).attr("width", x(1) - x(0)).attr("height", barH);
    g.append("rect")
      .attr("x", x(0)).attr("y", s.y).attr("width", d => x(d[s.key]) - x(0)).attr("height", barH)
      .attr("fill", d => d.color || "#555").attr("fill-opacity", s.opacity);
    g.append("text").attr("x", PANEL_WIDTH - valueW + 6).attr("y", s.y + barH - 1)
      .style("font-size", paired ? "10px" : null).text(d => pct(d[s.key]));
  });
  g.filter(d => d.ref != null).append("line").attr("class", "marker")
    .attr("x1", d => x(d.ref)).attr("x2", d => x(d.ref)).attr("y1", 1).attr("y2", rowH - 1);
}

// Context of a whole place (prep_data.R section 9). GDP exists only for states and Mexico.
const money = v => "$" + fmt(v);
const CONTEXT = [
  { key: "poblacion", label: "Population", src: "Census 2020", f: fmt },
  { key: "densidad", label: "People per km²", src: "Census 2020", f: fmt },
  { key: "share_ejidal", label: "Area that is ejido", src: "RAN polygons, INEGI", f: pct },
  { key: "share_pobreza", label: "People in poverty", src: "CONEVAL 2020", f: pct },
  { key: "share_pobreza_ext", label: "In extreme poverty", src: "CONEVAL 2020", f: pct },
  { key: "siap_valor_ha", label: "Crop value per sown ha", src: "SIAP 2023–25, pesos", f: money },
  { key: "siap_siniestrada", label: "Sown area lost", src: "SIAP 2023–25", f: d3.format(".1%") },
  { key: "pib_pc", label: "GDP per person", src: "INEGI 2023, 2018 pesos", f: money }
];
const ctxLabel = c => `${c.label}<br><span class="src">${c.src}</span>`;
const ctxValue = (c, d) => d && d[c.key] != null ? c.f(d[c.key]) : "n.a.";
const ctxShown = (...places) => CONTEXT.filter(c => c.key !== "pib_pc" || places.some(d => d && d.pib_pc != null));

// Two-column table: label (with its source) and value.
function contextTable(container, d) {
  const table = container.append("table").attr("class", "compare");
  ctxShown(d).forEach(c => {
    const tr = table.append("tr");
    tr.append("td").html(ctxLabel(c));
    tr.append("td").text(ctxValue(c, d));
  });
}

function drawSummary(title, rows, reference, ctx, level) {
  const panel = d3.select("#panel-body").html("");
  panel.append("h3").text(title);
  panel.append("p").attr("class", "facts").html(
    `${fmt(rows.length)} ejidos · ${d3.format(",.1f")(d3.sum(rows, r => r.sup_total_ha) / 1e6)} M ha<br>` +
    `${fmt(d3.sum(rows, r => r.n_inside))} businesses inside ejidos`);

  const own = typeShares(rows), ref = reference && typeShares(reference);
  panel.append("h4").text("Ejidos by type");
  bars(panel, TYPES.map((t, i) => ({ label: t.label, value: own[i], color: t.color, ref: ref && ref[i] })));

  const cov = coverShares(rows), refCov = reference && coverShares(reference);
  panel.append("h4").text("Ejido land by cover (2022)");
  bars(panel, COVERS.map((c, i) => ({ label: c.label, value: cov[i], ref: refCov && refCov[i] })));

  if (reference) panel.append("p").attr("class", "caption").html("<b>Black tick:</b> national value.");

  panel.append("h4").text(`Context (whole ${level}, all land)`);
  contextTable(panel, ctx);
}

// One strip plot: every ejido in the state as a dot, this ejido as a red line.
function strip(container, rows, current, value, scale, label, onSelect) {
  const h = 70, pad = 14;
  const x = scale.range([pad, PANEL_WIDTH - pad]);
  const rand = d3.randomLcg(42);                       // fixed seed: dots do not move
  const jitter = rows.map(() => 10 + rand() * (h - 30));

  container.append("p").attr("class", "caption").text(label);
  const svg = container.append("svg").attr("width", PANEL_WIDTH).attr("height", h);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - 16})`)
    .call(d3.axisBottom(x).ticks(5, scale.base ? "~s" : undefined).tickSizeOuter(0));
  svg.append("g").selectAll("circle").data(rows).join("circle")
    .attr("class", "dot")
    .attr("cx", d => x(value(d))).attr("cy", (d, i) => jitter[i]).attr("r", 2.5)
    .attr("fill", d => typeColor[d.type])
    .on("click", (event, d) => onSelect(d.cve_unica))
    .append("title").text(d => `${d.nombre_ejido} (${d.nombre_municipio})`);
  svg.append("line").attr("class", "this")
    .attr("x1", x(value(current))).attr("x2", x(value(current))).attr("y1", 4).attr("y2", h - 16);
}

function drawProfile(e, stateRows, onSelect, munCtx) {
  const panel = d3.select("#panel-body").html("");
  panel.append("h3").text(`Ejido ${e.nombre_ejido}`);
  panel.append("p").attr("class", "facts").html(
    `${e.nombre_municipio}, ${e.estado} · ${typeLabel[e.type]} ejido<br>` +
    `${fmt(e.sup_total_ha)} ha · ${pct(e.share_parcelada)} parcelled · ${fmt(e.num_ejidatarios)} members<br>` +
    `${fmt(e.n_inside)} businesses inside · dominio pleno: ${e.ever_dominio_pleno ? "yes" : "no"}`);

  const refCov = coverShares(stateRows);
  panel.append("h4").text("Land cover of this ejido (2022)");
  bars(panel, COVERS.map((c, i) => ({ label: c.label, value: e[c.key], ref: refCov[i] })));
  panel.append("p").attr("class", "caption").html("<b>Black tick:</b> state value.");

  panel.append("h4").text(`Among the ${fmt(stateRows.length)} ejidos of ${e.estado}`);
  const sized = stateRows.filter(r => r.sup_total_ha > 0);
  strip(panel, sized, e, r => r.sup_total_ha,
    d3.scaleLog(d3.extent(sized, r => r.sup_total_ha)), "Size, hectares (log scale)", onSelect);
  strip(panel, stateRows, e, r => r.share_parcelada,
    d3.scaleLinear([0, 1]), "Share of surface parcelled", onSelect);
  strip(panel, stateRows, e, r => r.density,
    d3.scaleSymlog(d3.extent(stateRows, r => r.density)).constant(0.1),
    "Businesses per km² (symmetric log scale)", onSelect);
  panel.append("p").attr("class", "caption").text("Click a dot to open that ejido.");

  panel.append("h4").text(`Context: municipality of ${e.nombre_municipio} (all land)`);
  contextTable(panel, munCtx);
}


// Compare mode: two places (state or municipality), each { title, rows }.
function drawCompare(a, b) {
  const panel = d3.select("#panel-body").html("");
  panel.append("h3").text(`${a.title} vs ${b.title}`);
  panel.append("p").attr("class", "caption").html(
    `<b>Solid bar:</b> ${a.title}. <b>Light bar:</b> ${b.title} (pink border on the map).`);

  const ta = typeShares(a.rows), tb = typeShares(b.rows);
  panel.append("h4").text("Ejidos by type");
  bars(panel, TYPES.map((t, i) => ({ label: t.label, value: ta[i], value2: tb[i], color: t.color })));

  const ca = coverShares(a.rows), cb = coverShares(b.rows);
  panel.append("h4").text("Ejido land by cover (2022)");
  bars(panel, COVERS.map((c, i) => ({ label: c.label, value: ca[i], value2: cb[i] })));

  const stats = [
    ["Ejidos", r => fmt(r.length)],
    ["Surface (M ha)", r => d3.format(",.1f")(d3.sum(r, d => d.sup_total_ha) / 1e6)],
    ["Businesses inside ejidos", r => fmt(d3.sum(r, d => d.n_inside))],
    ["Businesses per km² of ejido",
      r => d3.format(",.2f")(d3.sum(r, d => d.n_inside) / (d3.sum(r, d => d.area_km2) || 1))]
  ];
  panel.append("h4").text("In numbers");
  const table = panel.append("table").attr("class", "compare");
  table.append("tr").selectAll("th").data(["", a.title, b.title]).join("th").text(d => d);
  stats.forEach(([label, f]) =>
    table.append("tr").selectAll("td").data([label, f(a.rows), f(b.rows)]).join("td").text(d => d));

  // context of each whole place, below a divider row
  table.append("tr").attr("class", "divider").append("td").attr("colspan", 3).text("Whole place, all land");
  ctxShown(a.ctx, b.ctx).forEach(c => {
    const tr = table.append("tr");
    tr.append("td").html(ctxLabel(c));
    tr.append("td").text(ctxValue(c, a.ctx));
    tr.append("td").text(ctxValue(c, b.ctx));
  });
}
