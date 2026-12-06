# copies the article charts from the static notebook to www/charts as vega lite json
# run from inside interactive/ (where the notebook and this script are)
# python3 extract_charts.py

import json
import re

NOTEBOOK = "final_static_ejidos.ipynb"
OUT = "www/charts/"

# file name and a piece of the chart title, in the order of the article
# fig08 (the six small maps) had to be a png because its json is huge
CHARTS = [
    ("fig01", "Land Tenure in Mexico"),
    ("fig02", "Location of Mexico's Ejidos"),
    ("fig03", "Agrarian Nuclei by Type"),
    ("fig04", "Ejido by Type vs Ejido Land by Use"),
    ("fig05", "Common-land ejidos are in the north west"),
    ("fig06", "Over half of ejidos are grassland or savanna, what changes"),
    ("fig07", "Ejido land is mostly grassland and shrubland"),
    ("fig09", "Share of Ejidos with Dominio Pleno"),
    ("fig10", "Share of Land vs Share of Businesses"),
    ("fig11", "very few urban ejidos"),
    ("fig12", "25x more businesses"),
    ("fig13", "4.6x denser"),
    ("fig14", "first few hundred meters"),
]


# open the notebook
with open(NOTEBOOK) as f:
    notebook = json.load(f)


# find every altair chart in the outputs
specs = []
for cell in notebook["cells"]:
    if cell["cell_type"] != "code":
        continue
    for output in cell["outputs"]:
        if "data" not in output or "text/html" not in output["data"]:
            continue  # a printed number or an error, not html
        html = "".join(output["data"]["text/html"])
        start = html.find("})({")
        if start == -1:
            continue  # html but not a chart (for example a table)
        # raw_decode reads one json object and ignores what comes after it
        spec, end = json.JSONDecoder().raw_decode(html[start + 3:])
        specs.append(spec)

print("charts found in the notebook:", len(specs))


#title of a chart as plain text, to search it
def get_title(spec):
    title = spec.get("title", "")
    if isinstance(title, dict):
        title = title.get("text", "")
    if isinstance(title, list):
        title = " ".join(title)
    return title


# find each chart of the article, fix its title, add tooltips and save it
for name, piece in CHARTS:
    # the first chart whose title has that piece of text
    spec = None
    for s in specs:
        if piece in get_title(s):
            spec = s
            break
    if spec is None:
        print("not found:", name, piece)
        continue

    # drop  "Figure N:"
    # make the title a dict so there is only one case to handle
    if not isinstance(spec["title"], dict):
        spec["title"] = {"text": spec["title"]}
    text = spec["title"]["text"]
    if isinstance(text, list):
        text[0] = re.sub(r"^Figure \d+:\s*", "", text[0])  
    else:
        spec["title"]["text"] = re.sub(r"^Figure \d+:\s*", "", text)

    # tooltips 
    if "config" not in spec:
        spec["config"] = {}
    if "mark" not in spec["config"]:
        spec["config"]["mark"] = {}
    spec["config"]["mark"]["tooltip"] = True

    with open(OUT + name + ".json", "w") as f:
        json.dump(spec, f)
    print(name, get_title(spec)[:70])
