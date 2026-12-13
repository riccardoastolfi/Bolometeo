"""Aggiornamento indipendente per fonte. Tutti gli istanti in UTC."""

import json, math, sys, os, gzip, subprocess, statistics as st
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urlencode

out = Path("public/weather")

now = datetime.now(timezone.utc).replace(microsecond=0)
zones = json.loads((Path(__file__).resolve().parents[1]/"data/zones.json").read_text())
models = {
    "ICON-2I": "italia_meteo_arpae_icon_2i",
    "IFS": "ecmwf_ifs",
    "AIFS": "ecmwf_aifs025_single",
    "ICON": "icon_global",
    "ICON-EU": "icon_eu",
    "GFS": "gfs_global",
    "ARPEGE": "meteofrance_arpege_europe",
    "AROME": "meteofrance_arome_france",
    "ICON-CH2": "meteoswiss_icon_ch2",
}
fields = "temperature_2m relative_humidity_2m apparent_temperature precipitation weather_code pressure_msl cloud_cover visibility wind_speed_10m wind_direction_10m wind_gusts_10m uv_index".split()
keys = "t rh feel rain code pressure cloud vis wind dir gust uv".split()


def fetch(url, **params):
    if params:
        url += "?" + urlencode(params, safe=",")
    return subprocess.check_output(
        [
            "curl",
            "-fsSL",
            "--max-time",
            "90",
            "--retry",
            "1",
            "-A",
            "BOLOMETEO/1.0 "
            + os.getenv(
                "CONTACT", "https://github.com/" + os.getenv("GITHUB_REPOSITORY", "")
            ),
            url,
        ]
    )


def save(name, data):
    if not data:
        raise ValueError(name)
    raw = json.dumps(
        dict(updated=now.isoformat(), data=data),
        allow_nan=False,
        separators=(",", ":"),
        ensure_ascii=False,
    ).encode()
    out.mkdir(exist_ok=True)
    (out / (name + ".json.gz")).write_bytes(gzip.compress(raw, mtime=0))
    print(name, len(raw), flush=True)


def load(name):
    path = out / (name + ".json.gz")
    return json.loads(gzip.decompress(path.read_bytes())) if path.exists() else {}


def getpoint(indices):
    return {
        k: ",".join(str(zones[i][j]) for i in indices)
        for j, k in enumerate(["latitude", "longitude"], 1)
    }


def forecast(zone=None, *, fetch=fetch, save=save):
    for ids in ([[zone]] if zone is not None else [[0], list(range(1, 9)), list(range(9, 16))]):
        chosen = (
            models
            if ids == [0]
            else {k: models[k] for k in ["ICON-2I", "IFS", "AROME", "GFS"]}
        )
        a = json.loads(
            fetch(
                "https://api.open-meteo.com/v1/forecast",
                **getpoint(ids),
                hourly=",".join(fields),
                forecast_days=16,
                models=",".join(chosen.values())
            )
        )
        for i, p in zip(ids, a if isinstance(a, list) else [a]):
            h = p["hourly"]
            rows = []
            for n, time in enumerate(h["time"][:360]):
                row = {}
                for model, suffix in chosen.items():
                    r = {
                        k: h[f + "_" + suffix][n]
                        for f, k in zip(fields, keys)
                        if h.get(f + "_" + suffix) and h[f + "_" + suffix][n] != None
                    }
                    if -45 < r.get("t", -99) < 55:
                        row[model] = r
                if row:
                    rows.append([time + "Z", row])
            if len(rows) < 48 or len(rows[12][1]) < 2:
                raise ValueError(i)
            save("models" + str(i), rows)


def ensemble(*, fetch=fetch, save=save):
    h = json.loads(
        fetch(
            "https://ensemble-api.open-meteo.com/v1/ensemble",
            **getpoint([0]),
            hourly="temperature_2m,precipitation",
            forecast_days=15,
            models="ecmwf_ifs025"
        )
    )["hourly"]
    d = {}
    for i, time in enumerate(h["time"]):
        t, r = [
            sorted(v[i] for k, v in h.items() if k.startswith(f) and v[i] != None)
            for f in ["temperature", "precipitation"]
        ]
        if min(len(t), len(r)) >= 20:
            d[time + "Z"] = [
                t[len(t) // 10],
                t[int(len(t) * 0.9)],
                round(100 * sum(x >= 0.1 for x in r) / len(r)),
                len(r),
            ]
    save("ens", d)


def observations(month=None, *, fetch=fetch, save=save):
    stations = {}
    base = "https://dati-simc.arpae.it/opendata/osservati/meteo/"
    if month:
        import re, io

        if not re.fullmatch(r"\d{4}-\d{2}", month):
            raise ValueError(month)
        lines = gzip.GzipFile(
            fileobj=io.BytesIO(fetch(base + "storico/" + month + ".json.gz"))
        )
    else:
        lines = fetch(base + "realtime/realtime.jsonl").splitlines()
    for line in lines:
        a = json.loads(line)
        lat, lon = a["lat"] / 1e5, a["lon"] / 1e5
        if math.hypot((lat - 44.494) * 111, (lon - 11.343) * 79) > 16:
            continue
        meta = a["data"][0]["vars"]
        name = meta.get("B01019", {}).get("v")
        if not name:
            continue
        v = {}
        for d in a["data"][1:]:
            for code, (k, factor, offset, lo, hi) in {
                "B12101": ("t", 1, -273.15, -45, 55),
                "B11002": ("wind", 3.6, 0, 0, 250),
                "B11001": ("dir", 1, 0, 0, 360),
                "B13003": ("rh", 1, 0, 0, 100),
                "B13011": ("rain15", 1, 0, 0, 150),
            }.items():
                if d.get("timerange") != (
                    [1, 0, 900] if k == "rain15" else [254, 0, 0]
                ):
                    continue
                if code == "B12101" and d["level"][:2] != [103, 2000]:
                    continue
                x = d["vars"].get(code, {}).get("v")
                if x != None and lo <= x * factor + offset <= hi:
                    v[k] = round(x * factor + offset, 1)
        if v:
            site = stations.setdefault(
                name,
                dict(lat=lat, lon=lon, z=meta.get("B07030", {}).get("v"), hours={}),
            )
            site["hours"].setdefault(
                (
                    a["date"].replace(":00Z", "Z")
                    if a["date"].endswith(":00Z")
                    else a["date"]
                ),
                {},
            ).update(v)
    if not any("t" in v for s in stations.values() for v in s["hours"].values()):
        raise ValueError("ARPAE")
    save("arpa-" + month if month else "arpa", stations)


def air(*, fetch=fetch, save=save):
    h = json.loads(
        fetch(
            "https://air-quality-api.open-meteo.com/v1/air-quality",
            **getpoint([0]),
            hourly="european_aqi,pm10,pm2_5,nitrogen_dioxide,grass_pollen",
            forecast_days=5
        )
    )["hourly"]
    save(
        "air",
        {
            t + "Z": {k: v[i] for k, v in h.items() if k != "time" and v[i] != None}
            for i, t in enumerate(h["time"])
        },
    )


def met():
    from email.utils import parsedate_to_datetime
    import tempfile

    if not (os.getenv("CONTACT") or os.getenv("GITHUB_REPOSITORY")):
        return
    cache = load("met")
    if cache and now - datetime.fromisoformat(cache["updated"]) < timedelta(hours=6):
        return
    last = cache.get("data", {})
    if last.get("expires") and parsedate_to_datetime(last["expires"]) > now:
        return
    contact = (
        os.getenv("CONTACT") or "https://github.com/" + os.environ["GITHUB_REPOSITORY"]
    )
    with tempfile.TemporaryDirectory() as folder:
        header = Path(folder) / "headers"
        request = [
            "curl",
            "-fsSL",
            "--max-time",
            "60",
            "-A",
            "BOLOMETEO/1.0 " + contact,
            "-D",
            str(header),
        ]
        if last.get("modified"):
            request += ["-H", "If-Modified-Since: " + last["modified"]]
        response = subprocess.check_output(
            [
                *request,
                "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=44.494&lon=11.343",
            ]
        )
        headers = {
            k.lower(): v.strip()
            for line in header.read_text().splitlines()
            if ": " in line
            for k, v in [line.split(": ", 1)]
        }
        if not response and last:
            save("met", {**last, "expires": headers.get("expires")})
            return
    p = json.loads(response)["properties"]
    save(
        "met",
        dict(
            expires=headers.get("expires"),
            modified=headers.get("last-modified"),
            run=p["meta"]["updated_at"],
            values={
                a["time"][:16] + "Z": a["data"]["instant"]["details"]["air_temperature"]
                for a in p["timeseries"]
            },
        ),
    )


def alerts(*, fetch=fetch, save=save):
    a = json.loads(
        fetch(
            "https://allertameteo.regione.emilia-romagna.it/o/api/allerta/get-stato-allerta"
        )
    )
    save("alerts", {x["area"]: x["eventi"] for x in a if x["area"].startswith("C")})


def power(day):
    datetime.strptime(day, "%Y%m%d")
    raw = json.loads(
        fetch(
            "https://power.larc.nasa.gov/api/temporal/daily/point",
            parameters="T2M",
            community="RE",
            longitude=11.34,
            latitude=44.49,
            start=day,
            end=day,
            format="JSON",
        )
    )
    if raw["properties"]["parameter"]["T2M"][day] != -999:
        save("power", raw)


def archive(day):
    h = json.loads(
        fetch(
            "https://historical-forecast-api.open-meteo.com/v1/forecast",
            **getpoint([0]),
            hourly="temperature_2m",
            start_date=day,
            end_date=day,
            models="icon_eu"
        )
    )
    save("archive", h["hourly"])


if __name__ == "__main__":
    for job in sys.argv[1:] or [
        "forecast",
        "ensemble",
        "air",
        "observations",
        "alerts",
        "met",
    ]:
        try:
            if job.startswith("archive="):
                archive(job.split("=")[1])
            elif job.startswith("arpa="):
                observations(job.split("=")[1])
            elif job.startswith("power="):
                power(job.split("=")[1])
            else:
                globals()[job]()
        except Exception as e:
            print("::warning::", job, str(e)[:250])
