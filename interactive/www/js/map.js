// map, controls and the link between them and the side panel
// geography (state -> municipality -> ejido) is applied with "Show selection"
// ejido type, land cover and businesses update the map immediately

const MEXICO = [[-117.5, 14.3], [-86.5, 32.8]];
const ALL_TYPES = ["común", "mixto", "parcelado"];
const sel = { ent: "", mun: "", ejido: "", types: ALL_TYPES, cover: "" };
let rows, byId, ejidoGeo, municipios, estados;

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
    density: num("area_ejido_km2") > 0 ? num("n_inside") / num("area_ejido_km2") : 0,
    ever_dominio_pleno: d.ever_dominio_pleno === "TRUE",
    cob_area_ha: num("cob_area_ha")
  };
  COVERS.forEach(c => { r[c.key] = num(c.key); });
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
  d3.json("data/estados.geojson")
]).then(([r, eg, mg, sg]) => {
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
  d3.select("#panel").html(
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
  const menu = d3.select("#state");
  estados.features.map(f => f.properties)
    .sort((a, b) => d3.ascending(a.nomgeo, b.nomgeo))
    .forEach(p => menu.append("option").attr("value", p.cve_ent).text(p.nomgeo));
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

function reset() {
  Object.assign(sel, { types: ALL_TYPES, cover: "" });
  d3.selectAll("input[name=type]").property("checked", true);
  d3.select("input[name=cover][value='']").property("checked", true);
  d3.select("#mun-filter").property("value", "");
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
  if (sel.ent) ejidoFilter.push(["==", ["get", "ent"], sel.ent]);
  map.setFilter("ejidos-fill", ejidoFilter);
  map.setFilter("ejidos-line", ejidoFilter);
  map.setFilter("ejido-selected", ["==", ["get", "id"], sel.ejido]);
  map.setFilter("municipios-line", ["==", ["get", "cve_ent"], sel.ent]);
  map.setFilter("municipio-selected", ["==", ["get", "cvegeo"], sel.mun]);

  map.setPaintProperty("ejidos-fill", "fill-color", sel.cover
    ? ["interpolate", ["linear"], ["get", sel.cover], 0, "#f2f0f7", 1, "#3f007d"]
    : ["match", ["get", "type"], ...TYPES.flatMap(t => [t.key, t.color]), "#ccc"]);
  d3.select("#cover-legend").property("hidden", !sel.cover);
}

function updatePanel() {
  if (sel.ejido) {
    const e = byId.get(sel.ejido);
    drawProfile(e, rows.filter(r => r.ent === e.ent), showEjido);
    return;
  }
  const chosen = rows.filter(r => sel.types.includes(r.type) &&
    (!sel.ent || r.ent === sel.ent) && (!sel.mun || r.mun === sel.mun));
  let title = sel.ent ? stateName(sel.ent) : "All of Mexico";
  if (sel.mun) title = `${municipios.features.find(f => f.properties.cvegeo === sel.mun).properties.nomgeo}, ${title}`;
  drawSummary(title, chosen, sel.ent ? rows.filter(r => sel.types.includes(r.type)) : null);
}

// businesses: the 1% DENUE sample, loaded the first time it is requested 

function toggleBusinesses(show) {
  if (map.getLayer("denue")) {
    map.setLayoutProperty("denue", "visibility", show ? "visible" : "none");
    return;
  }
  d3.csv("data/denue_sample.csv").then(data => {
    const features = data.map(d => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [+d.longitud, +d.latitud] },
      properties: { sector: d.sector_label }
    }));
    map.addSource("denue", { type: "geojson", data: { type: "FeatureCollection", features } });
    map.addLayer({ id: "denue", type: "circle", source: "denue",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 1, 12, 3.5],
        "circle-color": "#222",
        "circle-opacity": 0.6
      } }, "ejido-selected");

    const sectors = [...new Set(data.map(d => d.sector_label))].sort();
    d3.select("#sector").selectAll("option.s").data(sectors).join("option")
      .attr("class", "s").attr("value", d => d).text(d => d);
    setBusinessFilter();
  });
}

function setBusinessFilter() {
  if (!map.getLayer("denue")) return;
  const s = d3.select("#sector").property("value");
  map.setFilter("denue", s ? ["==", ["get", "sector"], s] : null);
}
