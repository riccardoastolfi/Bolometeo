from weather import *

for key, hours, job in [
    ("models0", 6, forecast),
    ("ens", 12, ensemble),
    ("air", 12, air),
    ("met", 6, met),
]:
    try:
        last = load(key).get("updated")
        if not last or now - datetime.fromisoformat(last) >= timedelta(hours=hours):
            job()
    except Exception as e:
        print("::warning::", key, str(e)[:200])
