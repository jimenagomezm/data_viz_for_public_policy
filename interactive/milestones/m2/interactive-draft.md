# Ejido Exploration Directory

Jimena Gómez

## Goal

The goal has not changed since the proposal. The page is an interactive map of Mexico's ejidos. 
Readers can look at the whole country, one state, one municipality or one ejido. One purpose of this project is to
show that ejidos cover a lot of the mexican territory and that broad national data averages about ejidos hide their heterogeneity, 
land type, land cover and businesses vary a lot from place to place. 

One thing that has changed a bit is the fact that I'm having trouble with productivity data. I am exploring many options (Sentinel, FAO GAEZ, Fields of the World, SIAP)
but it likely won't be ready for this project. If I'm allowed, after the quarter is done I would like to continue adding to this as I will continue with my research on Mexican ejidos. I only have SIAP crop data so far, which is reported by municipality and mixes ejido land with private land, so it doesn't tell us anything about ejidos alone.

## How it is built

The page has three parts: controls on the left, the map in the middle and a panel of charts and important facts/data on the right.

- **MapLibre GL JS** to draw the map. The base map (streets and place names) comes from CARTO. On top of it I draw four layers: state borders, municipal borders, ejido polygons and business points. When the reader changes a control, MapLibre filters or recolors these layers without reloading them. Clicking an ejido on the map opens its profile.
- **D3.js** to load the data files and draw charts in the side panel, the bars for ejido type and land cover, and three strip plots that place the selected ejido among the other ejidos in its state. D3 also fills the dropdown menus.

Files:

```
www/
├── index.html        page layout and text
├── css/style.css     styles
├── js/map.js         map, controls, what happens on each click
├── js/panel.js       charts in the side panel
└── data/             ejidos.csv, ejidos.geojson, municipios.geojson,
                      estados.geojson, denue_sample.csv
```

## Data Challenges
- **Too many businesses:** DENUE lists 6.1 million businesses, too many for a web page. The draft shows a 1% random sample (61,382 points). For the final version I want to load all of them, maybe as a heat map when the reader is zoomed out, and/or as individual points, one municipality at a time, when the reader zooms in.
- **Heavy polygons:** The 30,390 ejido boundaries are simplified to about 200 m so the file stays smaller, but very small ejidos lose some detail when zoomed in 
- **Coarse land cover:** most of the satellite land cover data I've looked at has 500 m pixels, which is rough for small ejidos.

The draft uses no mock data but for the businesses it still only uses a sample. 

## Walk Through
1. The page opens on all of Mexico. Each ejido is colored by type (common, mixed or parcelled). The panel shows 30,390 ejidos and 91.2 million hectares: 18% common, 22% mixed and 60% parcelled, followed by land cover shares.
2. The reader for example picks Quintana Roo and presses *Show selection*. The map zooms to the state, shows
   its municipal borders and hides the other states. The bars will now describe Quintana Roo and a
   black tick on each bar shows the national value. Most ejidos there are common land for this case.
3. The reader types "isla" in the municipality box, picks Isla Mujeres, then picks the ejido Isla Mujeres and presses *Show selection*. The map zooms in and outlines the ejido in red. The panel shows its profile and key facts: size, share parcelled, members, businesses inside and land cover compared with the state.
4. Three strip plots show where this ejido falls among all ejidos in the state by size, share parcelled and businesses per squared km. Clicking any dot opens that ejido.
5. Choosing *Forest* recolors every ejido by its share of forest. *Show businesses* adds the business points, which can also be filtered by sector.
6. *Reset* goes back to all of Mexico.


## Questions

1. Is a 1% sample of businesses fine for the critique? I know it's hard so say but do you think it adds much to the directory? Since it's so big and would take long to render. 
2. Are the menus and buttons clear? Would it be better if each choice changed the map right away (as opposed to having to click show selection)?

