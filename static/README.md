# Exploring Mexican ejidos: half a country, barely understood
Jimena Gómez

## Description
Ejidos and agrarian communities, Mexico's *propiedad social*, cover almost half of the country's territory, yet they are rarely the unit of analysis in economic work. Mexico has grown slowly for decades, and the debate about why has focused on firms, taxes and informality, not on land. This project is a descriptive look at that half of the map: what an ejido is, how ejido land is split between parcelled and common-use land, what covers it, how far it has moved toward private property (*dominio pleno*), and where economic activity sits inside and around it.

The narrative follows five questions:
1. **What is an ejido?** Social property vs. private property, and the three types of ejido (common-land, mixed, parcelled).
2. **How are ejidos distributed?** Many small ejidos and a few giant ones, and how land type and ejido land vary by state.
3. **What covers ejido land?** Forest, shrubland, grassland/savanna and cropland b ejido land type.
4. **How much has been privatized?** The share of ejidos with at least one plot in dominio pleno.
5. **Where is the economic activity?** Businesses inside ejidos, the role of urban localities, business density by land type and by distance from the ejido border.

It closes with what the available data cannot show yet, and why better rural data matter.

![Screenshot of the final project](project_screenshot.png)

## Data Sources

- **Registro Agrario Nacional (RAN).** Perimeters of certified agrarian nuclei (ejido polygons)
  and the PHINA registry of agrarian acts (surface, parcelled vs. common-use land, dominio pleno),
  February 2026. https://datos.ran.gob.mx/conjuntoDatosPublico.php
- **INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE),** edition 05/2026.
  https://www.inegi.org.mx/app/mapa/denue/ (bulk download:
  https://www.inegi.org.mx/contenidos/masiva/denue/)
- **INEGI, Censo de Población y Vivienda 2020, Principales resultados por localidad (ITER).**
  https://www.inegi.org.mx/programas/ccpv/2020/
- **INEGI, Marco Geoestadístico,** December 2025 (state boundaries).
  https://www.inegi.org.mx/temas/mg/
- **NASA/USGS, MODIS Land Cover Type (MCD12Q1) v061,** yearly, 500 m, 2012–2022 (IGBP classes),
  aggregated to ejido polygons. https://lpdaac.usgs.gov/products/mcd12q1v061/
  DOI: 10.5067/MODIS/MCD12Q1.061
- **CONANP, Áreas Naturales Protegidas federales.**
  http://sig.conanp.gob.mx/website/pagsig/info_shape.htm
- Santiago Levy (2018), *Esfuerzos mal recompensados: la elusiva búsqueda de la prosperidad en México*


## Repository structure

```
├── README.md
├── data/
│   ├── ejidos.csv                  one row per ejido (30,390 rows) (RAN)
│   ├── estados.geojson             32 state polygons (INEGI)
│   ├── gradient_bins.csv           business density by 100 m distance band (150 rows) (INEGI)
│   ├── landcover_panel.csv         land cover by land type and year (33 rows) (MODIS)
│   ├── localidades.csv             one row per locality (189,432 rows) (INEGI)
│   ├── denue_by_sector.csv         national business mix by sector (23 rows) (INEGI)
│   └── denue_size_by_location.csv  business size inside vs. outside ejidos (7 rows) (INEGI)
├── scratch/
│   └── static_ejidos.ipynb         notebook will all the charts i considered and past versions
├── src/
│   └── final_static_ejidos.ipynb    notebook that generates every chart
├── milestones/
│   ├── m1_static.md                proposal
│   ├── m2_static.md                draft
└── static_viz/
    ├── visualizations/             all svg files with charts, editing file from inkscape
    └── static_project.pdf          final deliverable
```