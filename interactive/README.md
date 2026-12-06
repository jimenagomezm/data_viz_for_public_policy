# Ejido Explorer

Jimena Gómez

**Live site:** (https://jimenagomezm.github.io/data_viz_for_public_policy/interactive/www)


## Description

Ejidos and agrarian communities, Mexico's social property, cover close to half of the country's territory. Ejido Explorer is an interactive map of the roughly 30,000 ejidos that lets readers explore that land at any scale, from the whole country to a single ejido. Readers can filter ejidos by type (common, mixed or parcelled), color them by land cover, see where Mexico's 6.1 million businesses are, compare two states or municipalities, and color municipalities by context data such as poverty, population density or crop value. Added two more pages complete the site: Insights, with the interactive charts of the static project, and Article, with its full text.

![Screenshot of Ejido Explorer](screenshot.png)

## Repository structure

```
interactive/
├── README.md
├── screenshot.png
├── extract_charts.py (copies the article charts from the notebook to www/charts/)
├── final_static_ejidos.ipynb (final notebook of the static project (source of the charts))
├── milestones/  
└── www/   
    ├── index.html  (actual explorer: map, controls and side panel)
    ├── insights.html (Insights: 14 charts of the article)
    ├── article.html  (Article: full article pdf)
    ├── css/style.css
    ├── js/map.js  (map, controls and business layers, MapLibre GL JS)
    ├── js/panel.js (side panel charts and table, D3)
    ├── charts/  (vega-lite specs of charts in json)
    └── data/
        ├── ejidos.csv   (one row per ejido, 30390 rows)
        ├── ejidos.geojson  (ejido polygons)
        ├── municipios.geojson (2,478 municipal polygons)
        ├── estados.geojson  (32 state polygons)
        ├── contexto_municipios.csv  (context data by municipality)
        ├── contexto_estados.csv  (context data by state and for Mexico)
        ├── denue_grid.csv  (businesses counted in 5km cells, denue too large)
        ├── denue_by_sector.csv (business sectors)
        └── denue_mun/ (one file of business points per municipality to show points of businesses)
```

## Data Sources

- **Registro Agrario Nacional (RAN).** Ejido perimeters and the PHINA registry of agrarian acts,
  February 2026 (might need vpn to access via Mexico). https://datos.ran.gob.mx/conjuntoDatosPublico.php
- **INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE),** edition 05/2026.
  https://www.inegi.org.mx/app/mapa/denue/
- **INEGI, Marco Geoestadístico,** December 2025 (state and municipal boundaries, with population
  from the 2020 Census). https://www.inegi.org.mx/temas/mg/
- **NASA/USGS, MODIS Land Cover Type (MCD12Q1) v061,** 2022.
  https://lpdaac.usgs.gov/products/mcd12q1v061/ (DOI: 10.5067/MODIS/MCD12Q1.061)
- **CONEVAL, Medición de la pobreza municipal 2020.**
  https://www.coneval.org.mx/Medicion/Paginas/Pobreza-municipio-2010-2020.aspx
- **SIAP, Cierre de la producción agrícola por municipio,** 2023–2025.
  https://nube.agricultura.gob.mx/datosAbiertos/Agricola.php
- **INEGI, PIB por entidad federativa,** 2023, in 2018 pesos.
  https://www.inegi.org.mx/programas/pibent/2018/
- **CONAPO, population projections of Mexico 2020–2070** (mid-year population, to compute GDP per
  person)
  https://www.gob.mx/conapo/documentos/bases-de-datos-de-la-conciliacion-demografica-1950-a-2019-y-proyecciones-de-la-poblacion-de-mexico-2020-a-2070
