// map, controls and the link between them and the side panel
// geography (state -> municipality -> ejido) is applied with "Show selection"
// ejido type, land cover and businesses update the map immediately
// "Compare with…" (right panel) adds a second state or municipality, applied immediately

const MEXICO = [[-117.5, 14.3], [-86.5, 32.8]];
const ALL_TYPES = ["común", "mixto", "parcelado"];
const CMP_COLOR = "#c51b7d";   // border of the second place in compare mode
const sel = { ent: "", mun: "", ejido: "", types: ALL_TYPES, cover: "", cmp: null };   // cmp = { ent, mun }
let rows, byId, ejidoGeo, municipios, estados, ctxMun, ctxEst;

const map = new maplibregl.Map({
  container: "map",
  style: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  bounds: MEXICO
});
map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
const mapLoaded = new Promise(resolve => map.on("load", resolve));

function parseRow(d) {
  const num = k => +d[k] || 0;
  const r = {
    cve_unica: d.cve_unica,
    ent: d.cve_unica.slice(0, 2),
    mun: d.cve_municipio,
    type: d.land_type.split(" ")[0],  // "común (<5%)" to "común"
    nombre_ejido: d.nombre_ejido,
    nombre_municipio: d.nombre_municipio,
    estado: d.estado,
    sup_total_ha: num("sup_total_ha"),
    share_parcelada: Math.min(Math.max(num("share_parcelada"), 0), 1),  //registry has values > 1
    num_ejidatarios: num("num_ejidatarios"),
    n_inside: num("n_inside"),
    area_km2: num("area_ejido_km2"),
    density: num("area_ejido_km2") > 0 ? num("n_inside") / num("area_ejido_km2") : 0,
    ever_dominio_pleno: d.ever_dominio_pleno === "TRUE",
    cob_area_ha: num("cob_area_ha")
  };
  COVERS.forEach(c => { r[c.key] = num(c.key); });
  return r;
}

// Context tables (prep_data.R section 9): keys stay text ("01001"), the rest are numbers
// and an empty cell is a missing value (null).
function parseCtx(d) {
  const r = {};
  for (const k in d) r[k] = (k === "cvegeo" || k === "cve_ent") ? d[k] : (d[k] === "" ? null : +d[k]);
  return r;
}

// Bounding box of a geojson feature
function bbox(feature) {
  const pts = feature.geometry.coordinates.flat(Infinity);
  const lon = pts.filter((v, i) => i % 2 === 0), lat = pts.filter((v, i) => i % 2 === 1);
  return [[d3.min(lon), d3.min(lat)], [d3.max(lon), d3.max(lat)]];
}

// menus and panel need only the data, the map layers also wait for the base map.
const dataLoaded = Promise.all([
  d3.csv("data/ejidos.csv", parseRow),
  d3.json("data/ejidos.geojson"),
  d3.json("data/municipios.geojson"),
  d3.json("data/estados.geojson"),
  d3.csv("data/contexto_municipios.csv", parseCtx),
  d3.csv("data/contexto_estados.csv", parseCtx)
]).then(([r, eg, mg, sg, cm, ce]) => {
  ctxMun = new Map(cm.map(d => [d.cvegeo, d]));
  ctxEst = new Map(ce.map(d => [d.cve_ent, d]));   // "00" = all of Mexico
  rows = r;
  byId = new Map(rows.map(d => [d.cve_unica, d]));
  municipios = mg;
  estados = sg;

  // copy attributes the map needs into each polygon.
  eg.features.forEach(f => {
    const d = byId.get(f.properties.cve_unica);
    f.properties = { id: d.cve_unica, type: d.type, ent: d.ent };
    COVERS.forEach(c => { f.properties[c.key] = d[c.key]; });
  });
  ejidoGeo = eg;

  initControls();
  update();
}).catch(err => {
  d3.select("#panel-body").html(
    `<p class="error">The data could not be loaded. Open this page through a web server
     (e.g. <code>python3 -m http.server</code>), not by double-clicking the file.</p>`);
  console.error(err);
});

Promise.all([dataLoaded, mapLoaded]).then(() => { addLayers(); update(); });

function addLayers() {
  map.addSource("ejidos", { type: "geojson", data: ejidoGeo });
  map.addSource("municipios", { type: "geojson", data: municipios });
  map.addSource("estados", { type: "geojson", data: estados });

  map.addLayer({ id: "ejidos-fill", type: "fill", source: "ejidos", paint: { "fill-opacity": 0.8 } });
  map.addLayer({ id: "ejidos-line", type: "line", source: "ejidos",
    paint: { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0, 10, 0.8] } });
  map.addLayer({ id: "municipios-line", type: "line", source: "municipios",
    paint: { "line-color": "#777", "line-width": 0.6 } });
  map.addLayer({ id: "municipio-selected", type: "line", source: "municipios",
    paint: { "line-color": "#222", "line-width": 1.8 } });
  map.addLayer({ id: "estados-line", type: "line", source: "estados",
    paint: { "line-color": "#333", "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.2, 8, 2.2] } });
  map.addLayer({ id: "cmp-state-line", type: "line", source: "estados",
    paint: { "line-color": CMP_COLOR, "line-width": 3 } });
  map.addLayer({ id: "cmp-mun-line", type: "line", source: "municipios",
    paint: { "line-color": CMP_COLOR, "line-width": 2.5 } });
  map.addLayer({ id: "ejido-selected", type: "line", source: "ejidos",
    paint: { "line-color": "#b2182b", "line-width": 2.5 } });

  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false });
  map.on("mousemove", "ejidos-fill", e => {
    const d = byId.get(e.features[0].properties.id);
    map.getCanvas().style.cursor = "pointer";
    popup.setLngLat(e.lngLat).setHTML(
      `<b>Ejido:</b> ${d.nombre_ejido}<br>` +
      `<b>Municipality:</b> ${d.nombre_municipio}, ${stateName(d.ent)}<br>` +
      `<b>Type:</b> ${typeLabel[d.type]}`
    ).addTo(map);
  });
  map.on("mouseleave", "ejidos-fill", () => { map.getCanvas().style.cursor = ""; popup.remove(); });
  map.on("click", "ejidos-fill", e => showEjido(e.features[0].properties.id));
}

// geography menus: state -> municipality -> ejido 

const stateName = ent => estados.features.find(f => f.properties.cve_ent === ent).properties.nomgeo;

function fillStates() {
  const menus = d3.selectAll("#state, #cmp-state");
  estados.features.map(f => f.properties)
    .sort((a, b) => d3.ascending(a.nomgeo, b.nomgeo))
    .forEach(p => menus.append("option").attr("value", p.cve_ent).text(p.nomgeo));
}

// lower case without accents, so "michoacan" finds "Michoacán"
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// all municipalities grouped by state, or only those of the chosen state
// the filter text keeps municipalities whose own name or state name contains it
function fillMunicipios(ent, value = "") {
  const q = norm(d3.select("#mun-filter").property("value").trim());
  const menu = d3.select("#mun");
  menu.selectAll("option:not(:first-child), optgroup").remove();
  const groups = d3.groups(
    municipios.features.map(f => f.properties).filter(p =>
      (!ent || p.cve_ent === ent) &&
      (!q || norm(p.nomgeo).includes(q) || norm(stateName(p.cve_ent)).includes(q))),
    p => p.cve_ent);
  groups.sort((a, b) => d3.ascending(stateName(a[0]), stateName(b[0])));
  groups.forEach(([e, list]) => {
    const parent = ent ? menu : menu.append("optgroup").attr("label", stateName(e));
    list.sort((a, b) => d3.ascending(a.nomgeo, b.nomgeo))
      .forEach(p => parent.append("option").attr("value", p.cvegeo).text(p.nomgeo));
  });
  menu.property("value", value);
}

// ejidos of the chosen municipality or of the chosen state grouped by municipality
function fillEjidos(ent, mun, value = "") {
  const menu = d3.select("#ejido").property("disabled", !ent && !mun);
  menu.selectAll("option, optgroup").remove();
  menu.append("option").attr("value", "")
    .text(ent || mun ? "All ejidos" : "Choose a state or municipality first");
  const list = rows.filter(r => (mun ? r.mun === mun : r.ent === ent));
  const groups = d3.groups(list, r => r.nombre_municipio).sort((a, b) => d3.ascending(a[0], b[0]));
  groups.forEach(([name, ejidos]) => {
    const parent = mun ? menu : menu.append("optgroup").attr("label", name);
    ejidos.sort((a, b) => d3.ascending(a.nombre_ejido, b.nombre_ejido))
      .forEach(r => parent.append("option").attr("value", r.cve_unica).text(r.nombre_ejido));
  });
  menu.property("value", value);
}

// set the three menus without applying them
function setMenus(ent, mun, ejido) {
  d3.select("#state").property("value", ent);
  fillMunicipios(ent, mun);
  fillEjidos(ent, mun, ejido);
  markPending();
}

// "Show selection" turns green while the menus differ from what is applied (sel)
function markPending() {
  const pending = d3.select("#state").property("value") !== sel.ent ||
                  d3.select("#mun").property("value") !== sel.mun ||
                  d3.select("#ejido").property("value") !== sel.ejido;
  d3.select("#ok").classed("pending", pending);
}

function initControls() {
  fillStates();
  setMenus("", "", "");

  d3.select("#state").on("change", function () { setMenus(this.value, "", ""); });
  d3.select("#mun-filter").on("input", () => {
    fillMunicipios(d3.select("#state").property("value"), d3.select("#mun").property("value"));
    markPending();   // the chosen municipality may have been filtered out
  });
  d3.select("#mun").on("change", function () {
    const mun = this.value;
    setMenus(mun ? mun.slice(0, 2) : d3.select("#state").property("value"), mun, "");
  });
  d3.select("#ejido").on("change", markPending);
  d3.select("#ok").on("click", () => {
    apply(d3.select("#state").property("value"), d3.select("#mun").property("value"),
          d3.select("#ejido").property("value"));
  });
  d3.select("#reset").on("click", reset);

  d3.select("#compare").on("change", function () {
    d3.select("#compare-menus").property("hidden", !this.checked);
    setCompare();
  });
  d3.select("#cmp-state").on("change", function () { fillCmpMunicipios(this.value); setCompare(); });
  d3.select("#cmp-mun").on("change", setCompare);

  d3.selectAll("input[name=type]").on("change", () => {
    sel.types = d3.selectAll("input[name=type]:checked").nodes().map(n => n.value);
    update();
  });
  d3.selectAll("input[name=cover]").on("change", function () { sel.cover = this.value; update(); });
  d3.select("#show-business").on("change", function () { toggleBusinesses(this.checked); });
  d3.select("#sector").on("change", setBusinessFilter);

  d3.selectAll(".starts a").on("click", function (event) {
    event.preventDefault();
    if (this.dataset.state) { setMenus(this.dataset.state, "", ""); apply(this.dataset.state, "", ""); }
    if (this.dataset.ejido) showEjido(this.dataset.ejido);
  });
}

// apply a geography: zoom to it and redraw the panel.
function apply(ent, mun, ejido) {
  Object.assign(sel, { ent, mun, ejido });
  markPending();
  if (sel.cmp && !ejido) { setCompare(); return; }   // compare mode: zoom to both places
  let target = null;
  if (ejido) target = ejidoGeo.features.find(f => f.properties.id === ejido);
  else if (mun) target = municipios.features.find(f => f.properties.cvegeo === mun);
  else if (ent) target = estados.features.find(f => f.properties.cve_ent === ent);
  map.fitBounds(target ? bbox(target) : MEXICO, { padding: 40, maxZoom: 12 });
  markPending();
  update();
}

// clicking an ejido (map, strip plot, starting point) applies it directly
function showEjido(id) {
  const d = byId.get(id);
  setMenus(d.ent, d.mun, id);
  apply(d.ent, d.mun, id);
}

// compare mode: the second menu pair lists only states and municipalities
function fillCmpMunicipios(ent) {
  const menu = d3.select("#cmp-mun").property("disabled", !ent);
  menu.selectAll("option:not(:first-child)").remove();
  municipios.features.map(f => f.properties).filter(p => p.cve_ent === ent)
    .sort((a, b) => d3.ascending(a.nomgeo, b.nomgeo))
    .forEach(p => menu.append("option").attr("value", p.cvegeo).text(p.nomgeo));
  menu.property("value", "");
}

// bounding box of a state or municipality ("" = all of Mexico)
function regionBox(ent, mun) {
  if (mun) return bbox(municipios.features.find(f => f.properties.cvegeo === mun));
  if (ent) return bbox(estados.features.find(f => f.properties.cve_ent === ent));
  return MEXICO;
}

// read the compare menus into sel.cmp and zoom so both places are on screen
function setCompare() {
  sel.cmp = d3.select("#compare").property("checked")
    ? { ent: d3.select("#cmp-state").property("value"), mun: d3.select("#cmp-mun").property("value") }
    : null;
  if (sel.cmp && !sel.ejido) {
    const a = regionBox(sel.ent, sel.mun), b = regionBox(sel.cmp.ent, sel.cmp.mun);
    map.fitBounds([[Math.min(a[0][0], b[0][0]), Math.min(a[0][1], b[0][1])],
                   [Math.max(a[1][0], b[1][0]), Math.max(a[1][1], b[1][1])]], { padding: 40 });
  }
  update();
}

function reset() {
  Object.assign(sel, { types: ALL_TYPES, cover: "" });
  d3.selectAll("input[name=type]").property("checked", true);
  d3.select("input[name=cover][value='']").property("checked", true);
  d3.select("#mun-filter").property("value", "");
  d3.select("#compare").property("checked", false);
  d3.select("#compare-menus").property("hidden", true);
  d3.select("#cmp-state").property("value", "");
  fillCmpMunicipios("");
  sel.cmp = null;
  setMenus("", "", "");
  apply("", "", "");
}

// redraw map layers and panel from the applied selection

function update() {
  if (map.getLayer("ejidos-fill")) updateMap();
  updatePanel();
}

function updateMap() {
  const ejidoFilter = ["all", ["in", ["get", "type"], ["literal", sel.types]]];
  const ents = sel.cmp ? [sel.ent, sel.cmp.ent] : [sel.ent];   // "" = all of Mexico
  if (!ents.includes("")) ejidoFilter.push(["in", ["get", "ent"], ["literal", ents]]);
  map.setFilter("ejidos-fill", ejidoFilter);
  map.setFilter("ejidos-line", ejidoFilter);
  map.setFilter("ejido-selected", ["==", ["get", "id"], sel.ejido]);
  map.setFilter("municipios-line", ["in", ["get", "cve_ent"], ["literal", ents]]);
  map.setFilter("municipio-selected", ["==", ["get", "cvegeo"], sel.mun]);
  const cmp = sel.cmp && !sel.ejido ? sel.cmp : { ent: "", mun: "" };
  map.setFilter("cmp-state-line", ["==", ["get", "cve_ent"], cmp.mun ? "" : cmp.ent]);
  map.setFilter("cmp-mun-line", ["==", ["get", "cvegeo"], cmp.mun]);

  map.setPaintProperty("ejidos-fill", "fill-color", sel.cover
    ? ["interpolate", ["linear"], ["get", sel.cover], 0, "#f2f0f7", 1, "#3f007d"]
    : ["match", ["get", "type"], ...TYPES.flatMap(t => [t.key, t.color]), "#ccc"]);
  d3.select("#cover-legend").property("hidden", !sel.cover);
}

function updatePanel() {
  // comparison is for states and municipalities only, not for a single ejido
  d3.select("#compare-note").property("hidden", !(sel.ejido && sel.cmp));
  if (sel.ejido) {
    const e = byId.get(sel.ejido);
    drawProfile(e, rows.filter(r => r.ent === e.ent), showEjido, ctxMun.get(e.mun));
    return;
  }
  const region = (ent, mun) => rows.filter(r => sel.types.includes(r.type) &&
    (!ent || r.ent === ent) && (!mun || r.mun === mun));
  const title = (ent, mun) => {
    const t = ent ? stateName(ent) : "All of Mexico";
    return mun ? `${municipios.features.find(f => f.properties.cvegeo === mun).properties.nomgeo}, ${t}` : t;
  };
  // context of the whole place (not only its ejidos), from the tables of section 9
  const ctx = (ent, mun) => mun ? ctxMun.get(mun) : ctxEst.get(ent || "00");
  const place = (ent, mun) => ({ title: title(ent, mun), rows: region(ent, mun), ctx: ctx(ent, mun) });
  if (sel.cmp) {
    drawCompare(place(sel.ent, sel.mun), place(sel.cmp.ent, sel.cmp.mun));
    return;
  }
  const level = sel.mun ? "municipality" : sel.ent ? "state" : "country";
  drawSummary(title(sel.ent, sel.mun), region(sel.ent, sel.mun),
              sel.ent ? rows.filter(r => sel.types.includes(r.type)) : null, ctx(sel.ent, sel.mun), level);
}

// businesses (DENUE, all 6.1M): zoomed out, a heat map of 5 km cells
// (denue_grid.csv); zoomed in, the points of the municipalities on screen
// (denue_mun/<cvegeo>.csv). Both files are written by prep_data.R, section 8.

const POINTS_ZOOM = 9;     // from this zoom on, points replace the heat map
const MAX_MUNS = 80;       // don't load points while more municipalities than this are on screen
const BIZ_COLOR = "#2166ac";
const SECTOR_EN = {
  "11": "Agriculture, forestry and fishing", "21": "Mining", "22": "Utilities",
  "23": "Construction", "31": "Manufacturing", "43": "Wholesale trade", "46": "Retail trade",
  "48": "Transportation and warehousing", "51": "Information and media",
  "52": "Finance and insurance", "53": "Real estate and rental",
  "54": "Professional and technical services", "55": "Corporate offices",
  "56": "Business support services", "61": "Educational services",
  "62": "Health care and social assistance", "71": "Arts, entertainment and recreation",
  "72": "Accommodation and food services", "81": "Other services", "93": "Government"
};
let bizCodes = [];             // SCIAN codes of the chosen sector ([] = all sectors)
const munPoints = new Map();   // cvegeo -> promise of that municipality's points (downloaded once)
let munBoxes = null;           // bounding box of every municipality, to know which are on screen
let pointsRequest = 0;         // so a slow, older download cannot overwrite a newer one

// Heat-map weight of a cell: its number of businesses (of the chosen sector), on a log
// scale so that Mexico City (44,621 in one cell) does not hide everything else.
function heatWeight() {
  const get = c => ["coalesce", ["get", "s" + c], 0];
  const n = bizCodes.length === 0 ? ["get", "total"]
          : bizCodes.length === 1 ? get(bizCodes[0])
          : ["+", ...bizCodes.map(get)];
  return ["/", ["ln", ["+", 1, n]], Math.log(1 + 44621)];
}

function toggleBusinesses(show) {
  d3.select("#business-legend").property("hidden", !show);
  if (map.getLayer("denue-heat")) {
    ["denue-heat", "denue-pts"].forEach(id =>
      map.setLayoutProperty(id, "visibility", show ? "visible" : "none"));
    loadPoints();
    return;
  }
  Promise.all([
    d3.csv("data/denue_grid.csv", d3.autoType),
    d3.csv("data/denue_by_sector.csv")
  ]).then(([grid, sectors]) => {
    map.addSource("denue-grid", { type: "geojson", data: { type: "FeatureCollection",
      features: grid.map(({ lon, lat, ...counts }) =>
        ({ type: "Feature", geometry: { type: "Point", coordinates: [lon, lat] }, properties: counts })) } });
    map.addLayer({ id: "denue-heat", type: "heatmap", source: "denue-grid", maxzoom: POINTS_ZOOM + 1,
      paint: {
        "heatmap-weight": heatWeight(),
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 4, 5, 9, 30],
        "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 4, 0.5, 9, 1.2],
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"],
          0, "rgba(33,102,172,0)", 0.2, "#c6dbef", 0.5, "#6baed6", 0.8, "#2171b5", 1, "#08306b"],
        "heatmap-opacity": ["interpolate", ["linear"], ["zoom"], POINTS_ZOOM - 0.5, 0.85, POINTS_ZOOM + 0.5, 0]
      } }, "ejido-selected");

    const fadeIn = ["interpolate", ["linear"], ["zoom"], POINTS_ZOOM - 0.5, 0, POINTS_ZOOM + 0.5, 0.9];
    map.addSource("denue-pts", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({ id: "denue-pts", type: "circle", source: "denue-pts", minzoom: POINTS_ZOOM - 0.5,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 1.5, 12, 2.5, 15, 4.5],
        "circle-color": BIZ_COLOR,
        "circle-stroke-color": "#fff",
        "circle-stroke-width": 0.4,
        "circle-opacity": fadeIn,
        "circle-stroke-opacity": fadeIn
      } }, "ejido-selected");

    // Sector menu: SCIAN splits manufacturing (31-33) and transportation (48-49)
    // into several codes with the same name, so codes are grouped by name.
    const groups = d3.groups(sectors, d => d.sector_label).map(([es, list]) => {
      const codes = list.map(d => d.sector_code).sort();
      return { codes, label: `${SECTOR_EN[codes[0]]} (${es})` };
    }).sort((a, b) => d3.ascending(a.label, b.label));
    d3.select("#sector").selectAll("option.s").data(groups).join("option")
      .attr("class", "s").attr("value", d => d.codes.join(",")).text(d => d.label);

    map.on("moveend", loadPoints);
    setBusinessFilter();
    loadPoints();
  });
}

// Download (once) the points of the municipalities on screen and show only those.
function loadPoints() {
  if (!d3.select("#show-business").property("checked") || map.getZoom() < POINTS_ZOOM - 0.5) return;
  if (!munBoxes) munBoxes = municipios.features.map(f => ({ id: f.properties.cvegeo, box: bbox(f) }));
  const b = map.getBounds();
  const onScreen = munBoxes.filter(m =>
    m.box[0][0] < b.getEast() && m.box[1][0] > b.getWest() &&
    m.box[0][1] < b.getNorth() && m.box[1][1] > b.getSouth());
  if (onScreen.length > MAX_MUNS) return;

  const request = ++pointsRequest;
  Promise.all(onScreen.map(({ id }) => {
    if (!munPoints.has(id)) {
      munPoints.set(id, d3.csv(`data/denue_mun/${id}.csv`).then(data => data.map(d => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [+d.lon, +d.lat] },
        properties: { s: d.sector }
      }))).catch(() => []));   // a municipality with no businesses has no file
    }
    return munPoints.get(id);
  })).then(lists => {
    if (request !== pointsRequest) return;
    map.getSource("denue-pts").setData({ type: "FeatureCollection", features: lists.flat() });
  });
}

function setBusinessFilter() {
  const v = d3.select("#sector").property("value");
  bizCodes = v ? v.split(",") : [];
  if (!map.getLayer("denue-heat")) return;
  map.setPaintProperty("denue-heat", "heatmap-weight", heatWeight());
  map.setFilter("denue-pts", bizCodes.length ? ["in", ["get", "s"], ["literal", bizCodes]] : null);
}
