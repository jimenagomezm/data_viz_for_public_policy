# Jimena Gómez

## Description

Ejidos and agrarian communities are Mexico's social-property land. They cover close to half of the country, yet they are rarely the unit of analysis in economic work. My static project argued that this land is not uniform, but a static visualization can only show certain patterns and a few chosen examples. In my interactive project I want to help the reader answer specific questions they might have about specific places/ejidos/regions they care abput.

This project is an interactive map that lets readers explore that land at any scale, from the whole country to a single ejido. The reader can show or hide each type of ejido (common, mixed or parcelled), recolor ejidos by what covers their land (forest, shrubland, grassland, cropland, urban, water), add the businesses located on and around them, and focus on a state or a municipality. Clicking an ejido opens its profile and shows how it compares with every other ejido in its state, also it gives the user some basic data on the ejido like size in hectares, number of members of the assembly, share of parcellation, etc. 

The goal is for readers to see what a national average hides, and see for whatever state or ejido they pick, land type and land cover, how they vary sharply by region, that economic activity concentrates in a few ejidos, and that those ejidos are unusual. To guide readers who do not know where to start, the page will open with a short explanation of what an ejido is (showing the visualization for all of mexico) and offer a few starting points, such as Quintana Roo (94% of ejidos are common land), Tlaxcala (more than 90% are parcelled) and the Isla Mujeres ejido, whose roughly 13,000 businesses sit mostly in Cancún.
The intended audience readers interested in economic development, growth or land policy, with no prior knowledge of ejidos, people interested in Mexico.

## Technical Plan (Option A/B/C/D)

**Option C (Geospatial):** a map would be the centerpiece and most questions are about place, so a geospatial library is the right tool, I would add a side panel that responds to the reader's actions on the map.

**Libraries**
- **MapLibre GL JS** for the map, layers, zoom and click events.
- **D3.js** for the side panel, bars of land type and land cover for the selected place, with the national value as a marker, and strip plots placing the selected ejido among those in its state.
- **Vector tiles** (PMTiles) maybe for the polygons and business points. The ejido boundaries may be too heavy to load as GeoJSON. I have not built or tested these tiles yet. 

**Interactions**

| Control | User interaction | Display |
|:--------|:---------------------|:-------------|
| Geography | Picks a state, municipality, or searches an ejido by name | Map zooms and filters, D3 panel recalculates for that place |
| Ejido type | Toggles common, mixed and parcelled or all ejidos | Map shows only those ejidos, D3 panel recalculates |
| Land cover | Picks one cover, one at a time (maybe they can pick a few but it might not be helpful), or no cover| Each ejido is colored by its share of that cover |
| Businesses | Turns businesses on (maybe picks a sector) |     Individual points when zoomed in |
| Ejido | Clicks a polygon or a dot in the strip plot | Map zooms to it and its profile opens; dots and polygon stay linked |
- My idea is to have like a directory of ejidos, where one can go find most available information on all and any ejido.
- **Some inspiration**: Obviously very ambitious but I like this style of presenting the information and having the personalization of having the user pick their hometown.   https://www.nytimes.com/interactive/2018/08/30/climate/how-much-hotter-is-your-hometown.html


## Mockup

![Initial view of explorer](mockup.jpeg)

The left panel holds all the controls, the map reacts to them, and the panel on the right summarizes whatever is currently selected.

After choosing a state and municipality or clicking on the map, the map zooms in and the panel becomes the ejido's profile. 

## Data Sources 
--- 

### Data Source 1: DENUE, National Statistical Directory of Economic Units (INEGI)

**URL:** https://www.inegi.org.mx/contenidos/masiva/denue/ (bulk download, one ZIP per state)
Program page: https://www.inegi.org.mx/app/mapa/denue/

**Size:** 6,138,075 rows × 42 columns (raw). Edition 05/2026.

Every fixed business establishment in Mexico that INEGI enumerates, with name, 6-digit industry
classification (SCIAN), an employment size band, and latitude/longitude. Published by INEGI as one
CSV per state, there is no single national file, so the 33 files have to be stacked.

**Exploration already done:** I started working with this data over the summer so I have done some explorations in RStudio. I downloaded, stacked and cleaned the full national file and did point-in-polygon join against the ejido polygons: **898,719 establishments (14.6%) fall inside an ejido**. The national sector mix is dominated by micro-retail: 42% retail, 15% other services, 13% food and lodging.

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

## Questions
- Do you recommend any other libraries for this project? 
- Is this combination of filters enough interactivity that is beyond what is possible with a static visualization? 
