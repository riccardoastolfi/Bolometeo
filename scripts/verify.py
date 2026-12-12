"""Verifica prospettica su previsioni realmente salvate prima dell'osservazione."""

from weather import *

root = Path(".history")
root.mkdir(exist_ok=True)


def stamp(d):
    return d.strftime("%Y-%m-%dT%H:%MZ")


def append():
    for path in root.glob("*.json"):
        if datetime.fromtimestamp(path.stat().st_mtime, timezone.utc) < now - timedelta(
            days=94
        ):
            path.unlink()
    a = load("arpa")
    site = a.get("data", {}).get("Bologna idrografico", {})
    for k, r in site.get("hours", {}).items():
        if datetime.fromisoformat(k) < now - timedelta(days=93):
            continue
        path = root / ("obs" + k[:10] + ".json")
        prev = json.loads(path.read_text()) if path.exists() else {}
        prev[k] = r
        path.write_text(json.dumps(prev))
    m = load("models0")
    acq = datetime.fromisoformat(m["updated"])
    file = root / ("fc" + acq.strftime("%Y-%m-%d-%H") + ".json")
    if file.exists() or now - acq > timedelta(hours=1):
        return
    ens = load("ens")
    records = {}
    fused = json.load(open(".history/fused.tmp"))
    for t, raw in m["data"]:
        lead = (datetime.fromisoformat(t) - now).total_seconds() / 3600
        if not 0 < lead <= 24:
            continue
        pred = {k: v["t"] for k, v in raw.items()}
        pred["Fusion"] = fused[t]
        records[t] = [pred, ens.get("data", {}).get(t, [None] * 3)[2]]
    file.write_text(json.dumps(records))


def scores(errors):
    return {
        "n": len(errors),
        "mae": round(st.mean(map(abs, errors)), 3),
        "bias": round(st.mean(errors), 3),
        "rmse": round(math.sqrt(st.mean(e * e for e in errors)), 3),
    }


def verify():
    obs = {}
    for path in root.glob("obs*.json"):
        obs.update(json.loads(path.read_text()))
    chosen = {}
    for path in sorted(root.glob("fc*.json")):
        chosen.update(json.loads(path.read_text()))
    errors = {k: [] for k in [*models, "Fusion"]}
    rain = []
    for t, (pred, pop) in chosen.items():
        if t not in obs or datetime.fromisoformat(t) >= now:
            continue
        if "t" in obs[t] and errors.keys() <= pred.keys():
            for k, v in errors.items():
                v.append(pred[k] - obs[t]["t"])
        r = [
            obs.get(stamp(datetime.fromisoformat(t) - timedelta(minutes=j)), {}).get(
                "rain15"
            )
            for j in (0, 15, 30, 45)
        ]
        if pop != None and None not in r:
            rain.append((pop / 100, int(sum(r) >= 0.1)))
    data = {}
    if len(errors["IFS"]) >= 60:
        temp = {k: scores(v) for k, v in errors.items()}
        best = min(temp, key=lambda k: temp[k]["mae"])
        temp["winner"] = (
            "Fusion" if temp["Fusion"]["mae"] <= temp[best]["mae"] * 1.03 else best
        )
        data["temp"] = temp
    if rain:
        data["rain"] = {
            "n": len(rain),
            "brier": st.mean((p - y) ** 2 for p, y in rain),
            "accuracy": st.mean((p >= 0.5) == y for p, y in rain),
        }
    if data:
        save("scores", data)


if __name__ == "__main__":
    append()
    if "daily" in sys.argv:
        verify()
