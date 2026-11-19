// side panel: summary of the current selection or the profile of one ejido, key facts etc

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

// share of ejidos of each type
function typeShares(rows) {
  return TYPES.map(t => rows.filter(r => r.type === t.key).length / (rows.length || 1));
}

// land cover shares, weighted by each ejido's classified area.
function coverShares(rows) {
  const total = d3.sum(rows, r => r.cob_area_ha) || 1;
  return COVERS.map(c => d3.sum(rows, r => r[c.key] * r.cob_area_ha) / total);
}

// horizontal bars of shares and reference tick (to give sense of selection relative to group)
function bars(container, items) {
  const rowH = 20, labelW = 120, valueW = 40;
  const x = d3.scaleLinear([0, 1], [labelW, PANEL_WIDTH - valueW]);
  const svg = container.append("svg")
    .attr("width", PANEL_WIDTH).attr("height", items.length * rowH);
  const g = svg.selectAll("g").data(items).join("g")
    .attr("transform", (d, i) => `translate(0,${i * rowH})`);
  g.append("text").attr("y", 14).text(d => d.label);
  g.append("rect").attr("class", "track")
    .attr("x", x(0)).attr("y", 4).attr("width", x(1) - x(0)).attr("height", 12);
  g.append("rect")
    .attr("x", x(0)).attr("y", 4).attr("width", d => x(d.value) - x(0)).attr("height", 12)
    .attr("fill", d => d.color || "#555");
  g.filter(d => d.ref != null).append("line").attr("class", "marker")
    .attr("x1", d => x(d.ref)).attr("x2", d => x(d.ref)).attr("y1", 1).attr("y2", 19);
  g.append("text").attr("x", PANEL_WIDTH - valueW + 6).attr("y", 14).text(d => pct(d.value));
}

function drawSummary(title, rows, reference) {
  const panel = d3.select("#panel").html("");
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

  if (reference) panel.append("p").attr("class", "caption").text("Black tick: national value.");
}

// one strip plot, every ejido in the state as a dot and this ejido as a red line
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

function drawProfile(e, stateRows, onSelect) {
  const panel = d3.select("#panel").html("");
  panel.append("h3").text(`Ejido ${e.nombre_ejido}`);
  panel.append("p").attr("class", "facts").html(
    `${e.nombre_municipio}, ${e.estado} · ${typeLabel[e.type]} ejido<br>` +
    `${fmt(e.sup_total_ha)} ha · ${pct(e.share_parcelada)} parcelled · ${fmt(e.num_ejidatarios)} members<br>` +
    `${fmt(e.n_inside)} businesses inside · dominio pleno: ${e.ever_dominio_pleno ? "yes" : "no"}`);

  const refCov = coverShares(stateRows);
  panel.append("h4").text("Land cover of this ejido (2022)");
  bars(panel, COVERS.map((c, i) => ({ label: c.label, value: e[c.key], ref: refCov[i] })));
  panel.append("p").attr("class", "caption").text("Black tick: state value.");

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
}
