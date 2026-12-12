"""CTC e cartografia in coordinate metriche locali, tasselli da 1 km."""

from pathlib import Path
import math, json, gzip, subprocess, collections
import numpy as np
from PIL import Image
import mapbox_vector_tile as mvt
from scipy.ndimage import map_coordinates, gaussian_filter

dest = Path("public/city")
dest.mkdir(exist_ok=True)
cache = Path("/tmp/cart")
cache.mkdir(exist_ok=True)


def source(path, url):
    file = Path(path)
    if not file.exists():
        subprocess.run(
            ["curl", "-fsSL", "--retry", "2", url, "-o", path + ".part"], check=True
        )
        Path(path + ".part").rename(path)
    return file.read_bytes()


def save(name, data):
    (dest / (name + ".gz")).write_bytes(
        gzip.compress(json.dumps(data, separators=(",", ":")).encode(), mtime=0)
    )


base = "https://opendata.comune.bologna.it/api/explore/v2.1/catalog/datasets/"


def municipal(file, key):
    return json.loads(source(file, base + key + "/exports/geojson"))["features"]


lat, lon = 44.4942, 11.34672


def xy(point):
    return [round((point[0] - lon) * 79400, 1), round((lat - point[1]) * 111110, 1)]


def tile(x, y):
    return str(int(x // 1000)) + "_" + str(int(y // 1000))


parts = collections.defaultdict(lambda: [[], [], []])
for f in municipal("/tmp/city", "c_a944ctc_edifici_pl"):
    p = f["properties"]
    h = p["altezza_gr"] or 0
    if not 0 < h < 170:
        h = (p["quota_gron"] or 0) - (p["quota_pied"] or 0)
    if not 0 < h < 170:
        continue
    for polygon in (
        [f["geometry"]["coordinates"]]
        if f["geometry"]["type"] == "Polygon"
        else f["geometry"]["coordinates"]
    ):
        rings = [[xy(q) for q in ring[:-1]] for ring in polygon]
        if len(rings[0]) >= 3:
            parts[tile(*rings[0][0])][0].append([round(h, 1), rings])
print("volumi", sum(len(p[0]) for p in parts.values()), flush=True)
for f in municipal("/tmp/trees2", "alberi-manutenzioni"):
    if f.get("geometry") and f["geometry"]["type"] == "Point":
        q = xy(f["geometry"]["coordinates"])
        parts[tile(*q)][1].append(q)


def merc(x, y, z):
    return xy(
        (
            x * 360 / 2**z - 180,
            math.degrees(math.atan(math.sinh(math.pi * (1 - y * 2 / 2**z)))),
        )
    )


planet = json.loads(source("/tmp/info", "https://tiles.openfreemap.org/planet"))[
    "tiles"
][0]
for x in range(4351, 4356):
    for y in range(2961, 2966):
        a = mvt.decode(
            source(f"/tmp/cart/{x}-{y}.pbf", planet.format(z=13, x=x, y=y)),
            default_options={"y_coord_down": True},
        )
        for layer in ["transportation", "waterway"]:
            for f in a.get(layer, {}).get("features", []):
                prop = f["properties"]
                if prop.get("brunnel") == "tunnel":
                    continue
                kind = prop.get("class")
                if kind in ("path", "rail", "transit", "track", "service"):
                    continue
                g = f["geometry"]
                if "Line" not in g["type"]:
                    continue
                for line in (
                    [g["coordinates"]]
                    if g["type"] == "LineString"
                    else g["coordinates"]
                ):
                    pts = [merc(x + u / 4096, y + v / 4096, 13) for u, v in line]
                    parts[tile(*pts[0])][2].append(
                        [0 if layer == "waterway" else 1 if kind == "minor" else 2, pts]
                    )
for key, item in parts.items():
    save(key, item)
save("index", list(parts))
arr = np.zeros((768, 768))
for x in range(1087, 1090):
    for y in range(740, 743):
        name = f"/tmp/cart/{x}-{y}.png"
        source(
            name,
            f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/{x}/{y}.png",
        )
        a = np.array(Image.open(name), dtype=float)
        i, j = (y - 740) * 256, (x - 1087) * 256
        arr[i : i + 256, j : j + 256] = (
            a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
        )
v = np.arange(-16000, 16001, 50)
u = (lon + v / 79400 + 180) / 360 * 2048
w = (1 - np.arcsinh(np.tan(np.deg2rad(lat - v / 111110))) / np.pi) * 1024
grid = map_coordinates(
    gaussian_filter(arr, 1),
    np.meshgrid((w - 740) * 256 - 0.5, (u - 1087) * 256 - 0.5, indexing="ij"),
    mode="nearest",
)
save("terrain", np.round(grid).astype(int).tolist())
