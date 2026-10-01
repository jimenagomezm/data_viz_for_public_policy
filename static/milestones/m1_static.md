# Jimena Gómez

## Description

**Policy area:** economic development, rural vs urban economics, environmental economics
**Topic: ejidos, Mexico's system of communal land tenure.** Ejidos are collectively-held agrarian nuclei created by the land redistribution that followed the Mexican Revolution. They cover roughly **half of Mexico's national territory** and about **21 million people** live in them (about 17% of the total population), yet they are rarely the unit of analysis in economic work. Mexico has been growing very slowly for decades now, even slower than the rate of developed economies, very far behind than the expected growth of an emerging economy (Santiago Levy, *Esfuerzos mal recompensados*). Ejidos have never been used to explain economic development in Mexico or even just analyze their dynamics to understand them, maybe there is something there about productivity, land use, efficiency gains or losses that could shine a light on Mexican economic development.  

**Goal.** The visualizations will hopefully show different aspects of ejidos so we could understand them and their role (and how they maybe differ to private property) in the Mexican economy. (These questions will hopefully evolve, narrow, as the project evolves)
1. **Where economic activity actually is:** Map and quantify the businesses located inside ejidos versus in the land immediately surrounding them, and also comparing different structures of ejidos (common vs parcelled). 
2. **Why it is there:** Relate the tenure regime to what the land is physically used for. Collectively-held ejidos maybe forest, parcelled may be cropland, and that might mean they can be subject to different environmental regulations. 

The data I've gathered combines four categories:
- **Geospatial** (30,418 ejido polygons plus point locations for 6.1 million businesses)
- **Time series (this is limited)** (annual land cover, 2012–2022)
- **Hierarchy** (locality → ejido → municipality → state)
- **Categorical and numerical** variables (tenure regime, sector classification, employment bands, surface area, population). All sources share a common identifier (more below)

**Intended audience:** Readers with an interest in economic development or environmental policy who have no prior knowledge of the ejido system. 
---

## Data Sources

All five sources link through one of two keys: the **núcleo agrario identifier** (`cve_unica`) for anything measured at the ejido level and the **INEGI geostatistical locality key** (`cve_ent` + `cve_mun` + `cve_loc`) for anything measured at the locality level.
Businesses carry the locality key and are assigned to ejidos by point-in-polygon.

### Data Source 1: DENUE, National Statistical Directory of Economic Units (INEGI)

**URL:** https://www.inegi.org.mx/contenidos/masiva/denue/ (bulk download, one ZIP per state)
Program page: https://www.inegi.org.mx/app/mapa/denue/

**Size:** 6,138,075 rows × 42 columns (raw). Edition 05/2026.

Every fixed business establishment in Mexico that INEGI enumerates, with name, 6-digit industry
classification (SCIAN), an employment size band, and latitude/longitude. Published by INEGI as one
CSV per state, there is no single national file, so the 33 files have to be stacked.

**Exploration already done:** I started working with this data over the summer so I have done some explorations in RStudio. I downloaded, stacked and cleaned the full national file and did point-in-polygon join against the ejido polygons: **898,719 establishments (14.6%) fall inside an ejido**. The national sector mix is dominated by micro-retail: 42% retail, 15% other services, 13% food and lodging.

**Note on size:** The processed national point layer is 278 MB, which exceeds github's limit and the range suggested for this assignment. My plan is to commit the ejido level aggregation (30,418 rows). Most planned visualizations are at ejido level anyway; only one or two need individual points, and those can use a sampled subset.

### Data Source 2: PHINA, Perimeters of certified agrarian nuclei (RAN)

**URL:** https://datos.ran.gob.mx/conjuntoDatosPublico.php

**Size:** 30,418 polygons × 30 columns (after joining the attribute table described below).

Polygon boundaries for every certified ejido and agrarian community in the country, published by the Registro Agrario Nacional. I pair them with **PHINA**, the RAN's registry of agrarian acts (107,285 records across 32,274 nuclei), which supplies for each ejido its total surface, the surface under individual parcels versus collective use, the number of members (ejidatarios or assembly people), and whether it has gone through the certification and privatization steps.

**Exploration already done:** The two join exactly on the nucleus identifier, I derived the project's central categorical variable from the parcelled-surface share: *collective use* (<5% parcelled), *mixed*, and *parcelled* (≥50%). 

### Data Source 3: ITER, Principal Results by Locality, 2020 Population and Housing Census (INEGI)

**URL:** https://www.inegi.org.mx/contenidos/programas/ccpv/2020/datosabiertos/iter/iter_00_cpv2020_csv.zip
Program page: https://www.inegi.org.mx/programas/ccpv/2020/

**Size:** 195,662 rows × 286 columns raw, **189,432 mappable localities** after removing aggregate rows

Population and housing indicators for every locality in Mexico, with coordinates. This is an interesting data set even without the ejido lens. Important for the ejido study because the business directory's coverage rule is defined by locality population.

**Exploration already done** Coordinates come as degree–minute–second strings and need parsing. I placed all 189,432 localities against the ejido polygons: **80,704 fall inside an ejido**. The size istribution is extreme and is itself worth a visualization, **the median Mexican locality has 15 inhabitants**, and 97.8% of localities have fewer than 2,500 people while holding only 21.4% of the national population. Three pseudo-localities aggregating one and two dwelling settlements (397,479 people) have no coordinates and cannot be mapped (I document this as a limitation)

### Data Source 4: MCD12Q1, MODIS Land Cover Type, yearly (NASA)

**URL:** https://lpdaac.usgs.gov/products/mcd12q1v061/ · DOI: 10.5067/MODIS/MCD12Q1.061

**Size:** 334,510 rows × 11 columns as a balanced panel of 30,410 ejidos × 11 years (2012–2022).

Annual global land cover at 500 m resolution from NASA/USGS, classified under the IGBP scheme (17 classes). The version I hold has already been aggregated from raster to ejido polygons, giving each ejido the share of its classified surface in forest, shrubland, grassland and savanna, wetland, cropland, urban, mosaic and water.

**Exploration already done:** This is the only source with a time dimension, I was thinking of maybe using the panel for comparisons between ejidos within a year 


### Data Source 5: CONANP, Federal Protected Natural Areas

**URL:** http://sig.conanp.gob.mx/website/pagsig/info_shape.htm ·
http://geoportal.conabio.gob.mx/metadatos/doc/html/anpmx.html

**Size:** 30,418 rows × 17 columns

Boundaries of Mexico's federal protected natural areas, in six legal categories (biosphere reserve, national park, flora and fauna protection area, natural resources protection area, natural monument, sanctuary). 

**Exploration already done:** 2,802 ejidos (9.2%) overlap a federal protected area and 12.9% of all ejido surface in the country is under federal protection. Collective-use ejidos are 2.3 times more likely  to overlap one than parcelled ejidos. 


---

## Questions

1. **Data size** DENUE has 6.1 million rows (278 MB), which exceeds the limit on github, is that okay to use? It is an important data set for this analysis becasue it has all the businesses. I can commit an ejido level aggregation (30,418 rows), or I can submit a sample, is this okay?
