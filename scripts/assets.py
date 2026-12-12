from PIL import Image, ImageDraw
import json, gzip, glob

for w in (192, 512):
    im = Image.new("RGB", (512, 512), "#14233b")
    draw = ImageDraw.Draw(im)
    draw.ellipse((263, 92, 443, 272), "#ffbf50")
    for pts in [
        [(3, 36), (9, 14), (16, 14), (12, 36)],
        [(15, 36), (19, 3), (26, 3), (24, 36)],
        [(27, 36), (28, 23), (34, 23), (36, 36)],
    ]:
        draw.polygon([(x * 10 + 56, y * 10 + 56) for x, y in pts], "white")
    im.resize((w, w)).save("public/" + ("icon.png" if w == 192 else "icon512.png"))
im = Image.new("RGB", (2000, 1400), "#1a2c41")
draw = ImageDraw.Draw(im)


def coord(p):
    return (
        (p[0] / 79400 + 11.34672 - 11.23) * 10000,
        (44.57 - 44.4942 + p[1] / 111110) * 10000,
    )


for path in glob.glob("public/city/*_*.gz"):
    bs, trees, roads = json.load(gzip.open(path))
    for h, poly in bs:
        draw.polygon(list(map(coord, poly[0])), "#556378")
    for t in trees:
        draw.point(coord(t), "#50b391")
    for kind, pts in roads:
        draw.line(
            list(map(coord, pts)), "#6faade" if not kind else "#ad916b", width=kind or 3
        )
im.save("public/bologna.png")
