"""Public read-only weather feeds. Only fixed Bologna locations and providers."""
import json
import logging
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler
from threading import Lock
from time import monotonic
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen

from scripts import weather

TTL = {"arpa":900, "alerts":900, "radar":300, "air":3600, "ens":21600,
       **{f"models{i}":10800 for i in range(len(weather.zones))}}
locks = {k:Lock() for k in TTL}
cache = {}
retry_after = {}


def request(url, **params):
    if params:
        url += "?" + urlencode(params, safe=",")
    req = Request(url, headers={"User-Agent":"BOLOMETEO/1.0 https://github.com/riccardoastolfi/Bolometeo"})
    with urlopen(req, timeout=8) as response:
        return response.read()


def acquire(key):
    now = datetime.now(timezone.utc).replace(microsecond=0)
    result = {}
    def capture(name, data):
        if name != key or not data:
            raise ValueError("Invalid response")
        result.update(updated=now.isoformat(), data=data)
    args = dict(fetch=request,save=capture)
    if key=="radar":
        from scripts import radar
        radar.update(now=now,load=lambda _:cache.get(key,({},0))[0],**args)
    elif key.startswith("models"):
        weather.forecast(int(key[6:]),**args)
    else:
        {"arpa":weather.observations,"ens":weather.ensemble,
         "air":weather.air,"alerts":weather.alerts}[key](**args)
    return result


def snapshot(key):
    with locks[key]:
        old,expiry=cache.get(key,(None,0))
        if monotonic()<expiry:
            return old, max(1,int(expiry-monotonic()))
        if monotonic()>=retry_after.get(key,0):
            try:
                fresh=acquire(key)
                if not fresh.get("data"):
                    raise ValueError("No data")
                cache[key]=(fresh,monotonic()+TTL[key])
                return fresh,TTL[key]
            except Exception as exc:
                logging.warning("Provider %s: %s",key,type(exc).__name__)
                retry_after[key]=monotonic()+60
        return old,60


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        params=parse_qs(urlsplit(self.path).query)
        key=params.get("source",[""])[0]
        if key not in TTL or len(params)!=1 or len(params["source"])!=1:
            self.send_error(400)
            return
        result,age=snapshot(key)
        body=json.dumps(result or {"error":"Fonte non disponibile"},separators=(",",":"),allow_nan=False).encode()
        self.send_response(200 if result else 503)
        self.send_header("Content-Type","application/json")
        self.send_header("Cache-Control","public, max-age=0, must-revalidate")
        if result:
            self.send_header("Vercel-CDN-Cache-Control",f"public, s-maxage={age}, stale-if-error=3600")
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)
