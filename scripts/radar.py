"""ARPAE ZLR, campionamento metrico centrato su Piazza Maggiore."""

import re, io
if __package__:
    from .weather import fetch, now, timedelta, save, load, datetime, timezone
else:
    from weather import fetch, now, timedelta, save, load, datetime, timezone
import h5py, pyproj, numpy as np


def decode(blob):
    with h5py.File(io.BytesIO(blob)) as f:
        g = f["dataset1/data1"]
        meta = g["what"].attrs
        where = f["where"].attrs
        if (
            meta["quantity"] != b"DBZH"
            or g["data"].shape != (440, 440)
            or where["xscale"] != 1000
            or where["yscale"] != 1000
        ):
            raise ValueError("Griglia ZLR sconosciuta")
        axis = np.arange(-60, 61)
        lon, lat = np.meshgrid(11.343 + axis / 79.4, 44.494 - axis / 111.11)
        x, y = pyproj.Proj(where["projdef"].decode())(lon, lat)
        sign = 1 if where["UL_lat"] < where["LL_lat"] else -1
        idx = ((220 + sign * y / 1000).astype(int), (220 + x / 1000).astype(int))
        values = g["data"][:][idx]
        dbz = values * meta["gain"] + meta["offset"]
        dbz[values == meta["undetect"]] = -100
        dbz[values == meta["nodata"]] = -200
        return dbz.tolist()


def shift(a, b, span):
    a, b = np.array(a) >= 15, np.array(b) >= 15
    if min(a.sum(), b.sum()) < 100:
        return None
    limit = int(span * 1.5)
    scores = []
    for y in range(-limit, limit + 1):
        for x in range(-limit, limit + 1):
            sample = np.roll(a, (y, x), axis=(0, 1))[limit:-limit, limit:-limit]
            target = b[limit:-limit, limit:-limit]
            score = 2 * (target & sample).sum() / max(1, target.sum() + sample.sum())
            scores.append((score, -x * x - y * y, x, y))
    score, _, x, y = max(scores)
    if score < 0.65 or x * x + y * y >= limit**2:
        return None
    return (x / span, y / span)


def motion(frames):
    if len(frames) < 3:
        return
    steps = []
    for a, b in zip(frames[-3:-1], frames[-2:]):
        dt = (
            datetime.fromisoformat(b["time"]) - datetime.fromisoformat(a["time"])
        ).total_seconds() / 60
        if not 4 <= dt <= 10:
            return
        vector = shift(a["grid"], b["grid"], dt)
        if vector is None:
            return
        steps.append(vector)
    if np.linalg.norm(np.subtract(*steps)) < 0.32:
        return np.mean(steps, axis=0).tolist()


def update(*, now=now, fetch=fetch, save=save, load=load):
    previous = {f["time"]: f for f in load("radar").get("data", {}).get("frames", [])}
    files = {}
    for day in [now, now - timedelta(days=1)]:
        base = "https://dati-simc.arpae.it/opendata/radar/zlr/" + day.strftime(
            "%Y/%m/%d/"
        )
        for stamp in re.findall(r'href="itspc_(\d{14})\.h5"', fetch(base).decode()):
            d = datetime.strptime(stamp, "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
            if timedelta(0) <= now - d < timedelta(hours=2):
                files[d.isoformat()] = base + "itspc_" + stamp + ".h5"
        if len(files) >= 7:
            break
    frames = [
        previous[t] if t in previous else dict(time=t, grid=decode(fetch(files[t])))
        for t in sorted(files)[-7:]
    ]
    if not frames:
        raise ValueError("Nessuna scansione recente")
    save("radar", dict(frames=frames, velocity=motion(frames)))


if __name__ == "__main__":
    update()
