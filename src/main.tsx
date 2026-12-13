import { locate, type Fix } from "./lib/location";
import { Install } from "./components/Install";
import { Radar } from "./components/Radar";
import { useEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  Maximize,
  Minimize,
  Plus,
  Minus,
  Navigation,
  Info,
  ChevronDown,
  ChevronUp,
  MapPin,
  Star,
  Droplets,
  Wind,
  CloudRain,
  LocateFixed,
  RefreshCw,
  CalendarDays,
  X,
  ArrowUp,
  ArrowDown,
  Sunrise,
  Sunset,
  Settings2,
  Search,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import SunCalc from "suncalc";
import { view } from "./map/view";
import { Particles } from "./map/effects/Particles";
import { collect } from "./weather/providers/load";
import { read, areas, nearest, xy, clock, date, places } from "./lib/data";
import { layers } from "./weather/layers";
import { timeline } from "./weather/fusion";
import { condition, Weather } from "./components/Weather";
import { Forecast, days } from "./components/Forecast";
import { Timeline } from "./components/Timeline";
import { Details, Advice, stamp } from "./components/Details";
type MapView = Awaited<ReturnType<typeof view>>;
const locationTitle = "Esplora Bologna",
  details = "Dentro la previsione",
  settings = "Impostazioni",
  levels = "Livelli";
function App() {
  const box = useRef<HTMLDivElement>(null);
  const [map, ready] = useState<MapView>(),
    [failed, fail] = useState(false),
    bearing = useRef(0.96);
  const [area, select] = useState(0),
    [data, setData] = useState<any>(),
    [error, err] = useState(false),
    [now, time] = useState(Date.now());
  const [modal, open] = useState(""),
    [idx, setIdx] = useState<number>(),
    [hidden, hide] = useState(false),
    [collapsed, collapse] = useState(innerWidth < 850),
    [flat, flatten] = useState(false);
  const [layer, overlay] = useState(""),
    [lite, quality] = useState(innerWidth < 700),
    [pins, labels] = useState(true),
    [search, query] = useState("");
  const [grid, storeGrid] = useState<any>();
  const [stars, save] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("stars") || "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    let active = true;
    view(
      box.current!,
      (x, z) => {
        if (active) {
          select(nearest(x, z));
          open(details);
          setIdx(undefined);
        }
      },
      (angle) => {
        bearing.current = angle;
        box.current?.parentElement?.style.setProperty(
          "--north",
          135 - (angle * 180) / Math.PI + "deg",
        );
      },
      flatten,
    )
      .then((m) => {
        if (active) {
          quality(m.lite);
          ready(m);
        } else m.dispose();
      })
      .catch(() => fail(true));
    const mq = matchMedia("(max-width:849px)");
    const resize = () => collapse(mq.matches);
    mq.addEventListener("change", resize);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hide(false);
        open("");
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      active = false;
      mq.removeEventListener("change", resize);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const manual = useRef(() => {});
  const [busy, working] = useState(false);
  const [checkedAt, checkedTime] = useState(0);
  const [minute, tick] = useState(Date.now());
  useEffect(() => {
    let active = true,
      checking = false,
      last = 0;
    async function reload(force = false) {
      if (checking || document.hidden || (!force && Date.now() - last < 60000))
        return;
      checking = true;
      working(true);
      last = Date.now();
      try {
        await collect(
          area,
          (r) => {
            if (!active) return;
            setData({ ...r, area });
            time(Date.now());
            tick(Date.now());
            err(false);
          },
          force,
        );
        if (active) {
          storeGrid(undefined);
          if (force) checkedTime(Date.now());
        }
      } catch {
        if (active) err(true);
      } finally {
        checking = false;
        if (active) working(false);
      }
    }
    manual.current = () => void reload(true);
    const resume = () => void reload();
    resume();
    const timer = setInterval(resume, 300000);
    const clockTimer = setInterval(() => tick(Date.now()), 60000);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      active = false;
      clearInterval(timer);
      clearInterval(clockTimer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [area]);
  useEffect(() => {
    if (!checkedAt) return;
    const t = setTimeout(() => checkedTime(0), 4000);
    return () => clearTimeout(t);
  }, [checkedAt]);
  const series = useMemo(
    () => data && timeline(data, data.area, now),
    [data, now],
  ) as ReturnType<typeof timeline> | undefined;
  const i = series ? Math.min(idx ?? series.start, series.list.length - 1) : 0;
  const row = series?.list[i],
    v = row?.v,
    d = row?.d;
  const [, lat, lon] = areas[area];
  const sun = d && SunCalc.getTimes(d, lat, lon);
  useEffect(() => {
    if (map && v && d) {
      const pos = SunCalc.getPosition(d, lat, lon);
      map.weather(pos.altitude, pos.azimuth, v.cloud ?? 0, v.vis, v.code);
    }
  }, [map, row, area]);
  const spatial =
    !!layer &&
    layer !== "pop" &&
    Object.keys(layers).indexOf(layer) < 11 &&
    i >= (series?.start || 0);
  useEffect(() => {
    if (spatial && !grid)
      read("weather/grid.json")
        .then((g) => storeGrid(g.data))
        .catch(() => {});
  }, [spatial, grid]);
  useEffect(() => {
    if (!map || !d) return;
    const key = new Date(Math.ceil(+d / 36e5) * 36e5)
      .toISOString()
      .slice(0, 16);
    const spec = layers[layer];
    const values = spatial && grid ? grid.map((r: any) => r[key]?.[layer]) : [];
    map.layer(values, spec?.[2], spec?.[3]);
    if (values.length) flatten(true);
  }, [map, d, grid, spatial, layer]);
  const [fix, setFix] = useState<Fix>();
  const [locating, setLocating] = useState(false);
  const [notice, message] = useState("");
  useEffect(() => {
    if (!notice || locating) return;
    const id = setTimeout(() => message(""), 7500);
    return () => clearTimeout(id);
  }, [notice, locating]);
  useEffect(() => {
    map?.position(fix);
    if (!fix) return;
    const id = setTimeout(() => setFix(undefined), 300000);
    return () => clearTimeout(id);
  }, [fix, map]);
  async function gps() {
    if (locating) return;
    setLocating(true);
    message("Ricerca della posizione…");
    try {
      const pos = await locate();
      go(pos.zone, [pos.x, pos.z], true);
      setFix(pos);
      message(
        "Posizione rilevata · precisione circa " +
          pos.accuracy +
          " m. Meteo di zona · " +
          areas[pos.zone][0],
      );
    } catch (error) {
      setFix(undefined);
      message(
        error instanceof Error ? error.message : "Posizione non disponibile.",
      );
    } finally {
      setLocating(false);
    }
  }
  function go(k: number, p?: number[], isGPS = false) {
    if (!isGPS && failed) setFix(undefined);
    select(k);
    overlay("");
    open("");
    query("");
    setIdx(undefined);
    flatten(false);
    const [, a, b] = areas[k];
    const [x, z] = p || (k === 0 ? [0, 0] : xy(a, b));
    map?.go(x, z, isGPS);
  }
  if (!row || !v || !d || !sun || !series || data.area !== area)
    return (
      <>
        <div id="map" ref={box} />
        <div className="load">
          {error ? (
            <button onClick={() => (area ? go(0) : manual.current())}>
              {area
                ? "Zona non disponibile · Torna al centro"
                : "Dati non disponibili · Riprova"}
            </button>
          ) : (
            "BOLOMETEO"
          )}
        </div>
      </>
    );
  const { list, start, rows } = series;
  const archive = Math.abs(series.current - now) > 3600000;
  const day = days(rows).find((a) => date(a.noon.d) === date(d));
  const observed =
    !archive &&
    series.site &&
    Math.abs(minute - Date.parse(series.site.key)) < 5400000;
  const sourceTime = observed ? series.site!.key : data.models.updated;
  const age = Math.max(
    0,
    Math.floor((minute - Date.parse(sourceTime)) / 60000),
  );
  const stale =
    archive ||
    error ||
    Math.abs(minute - Date.parse(data.models.updated)) > 12 * 36e5 ||
    !data.arpa ||
    minute - Date.parse(data.arpa.updated) > 5400000 ||
    (observed && age > 45);
  const warning = data.alerts?.data?.C2?.split(",").some((s: string) =>
    /yellow|orange|red/.test(s),
  );
  const chooseDay = (key: string) => {
    const j = list.findIndex((r, n) => n >= start && date(r.d) === key);
    if (j >= 0) setIdx(j);
    if (innerWidth < 850) collapse(true);
  };
  const value = v[layer],
    spec = layers[layer];
  return (
    <>
      <div id="map" ref={box} className={pins && !hidden ? "" : "nopins"} />
      {failed && (
        <div className="fallback">
          <div
            className="raster"
            style={
              fix
                ? {
                    transform:
                      "translate(" +
                      (50 - (fix.lon - 11.23) * 500) +
                      "%," +
                      (50 - ((44.57 - fix.lat) * 100) / 0.14) +
                      "%)",
                  }
                : undefined
            }
          >
            <img src="./bologna.png" alt="Bologna 2D" />
            {areas.map(([n, a, b], k) => (
              <button
                key={k}
                style={{
                  left: ((b - 11.23) / 0.2) * 100 + "%",
                  top: ((44.57 - a) / 0.14) * 100 + "%",
                }}
                onClick={() => go(k)}
              >
                {n}
              </button>
            ))}
          </div>
          {fix && (
            <span
              className="gps-dot"
              role="img"
              aria-label="Posizione rilevata"
            />
          )}
        </div>
      )}
      <Particles v={v} bearing={bearing} wind={layer === "wind"} />
      {spec && value != null && (
        <div
          className="wash"
          style={{
            background:
              "hsl(" +
              Math.max(
                0,
                225 - (225 * (value - spec[2])) / (spec[3] - spec[2]),
              ) +
              " 90% 60% / .21)",
          }}
        />
      )}
      {!hidden ? (
        <>
          <div className="shade" />
          {!modal && <Install />}
          <header>
            <div className="brand">
              <svg width="37" height="36" viewBox="0 0 40 40">
                <circle cx="29" cy="12" r="8" fill="#ffbf50" />
                <path
                  fill="currentColor"
                  d="M3 36L9 14h7l-4 22zm12 0L19 3h7l-2 33zm12 0 1-13h6l2 13z"
                />
              </svg>
              BOLO<span>METEO</span>
            </div>
            <div className={"status" + (stale ? " outdated" : "")}>
              <button onClick={() => open(details)} title={stamp(sourceTime)}>
                <i className={stale ? "old" : ""} />
                {archive
                  ? "Archivio"
                  : stale
                    ? "Dati datati"
                    : observed
                      ? "ARPAE"
                      : "Modelli"}
                <span>
                  {clock(new Date(sourceTime))} ·{" "}
                  {age < 1
                    ? "ora"
                    : age < 60
                      ? age + " min fa"
                      : Math.floor(age / 60) + " h fa"}
                </span>
              </button>
              <button
                className="refresh"
                aria-label="Aggiorna dati meteo"
                title="Aggiorna dati meteo"
                aria-busy={busy}
                disabled={busy}
                onClick={() => manual.current()}
              >
                <RefreshCw />
              </button>
            </div>
            {!!checkedAt && (
              <div className="refresh-report glass" role="status">
                {navigator.onLine
                  ? "Controllo completato"
                  : "Offline · dati salvati"}{" "}
                · {observed ? "Misura" : "Modelli"} {stamp(sourceTime)}
              </div>
            )}
            <nav>
              <button
                className="glass level"
                onClick={() => open(levels)}
                aria-label="Livelli"
              >
                <Layers />
                {warning && <b className="warning">!</b>}
                <span>{spec?.[0] || levels}</span>
              </button>
              <button
                className="glass circle"
                aria-label="Impostazioni"
                onClick={() => open(settings)}
              >
                <Settings2 />
              </button>
              <button
                className="glass circle"
                aria-label="Nascondi interfaccia"
                onClick={() => hide(true)}
              >
                <Maximize />
              </button>
            </nav>
          </header>
          <section className="summary">
            <button className="place" onClick={() => open(locationTitle)}>
              <MapPin size={21} />
              {area ? areas[area][0] : "Bologna"}
              <ChevronDown size={18} />
            </button>
            <div className="temp">
              {Math.round(v.t)}°
              <Weather
                code={v.code}
                night={d < sun.sunrise || d > sun.sunset}
                size={86}
              />
            </div>
            <div className="condition">{condition(v.code)}</div>
            <div className="range">
              {v.feel != null && (
                <>
                  Percepita {Math.round(v.feel)}° <em />
                </>
              )}
              {day && (
                <>
                  <ArrowUp />
                  {Math.round(day.max)}° <ArrowDown />
                  {Math.round(day.min)}°
                </>
              )}
            </div>
            <button className="stats" onClick={() => open(details)}>
              <div>
                <Wind />
                {v.wind != null ? Math.round(v.wind) + " km/h" : "—"}
                <span>Vento</span>
              </div>
              <div>
                <Droplets />
                {v.rh != null ? Math.round(v.rh) + "%" : "—"}
                <span>Umidità</span>
              </div>
              <div>
                <CloudRain />
                {v.rain15 != null
                  ? v.rain15 + " mm"
                  : v.pop != null
                    ? v.pop + "%"
                    : "—"}
                <span>{v.rain15 != null ? "Ultimi 15 min" : "Pioggia"}</span>
              </div>
            </button>
            <button className="source" onClick={() => open(details)}>
              <Info />
              {row.obs
                ? row.obs + " · " + clock(new Date(row.from!))
                : "Fusion · " + stamp(d)}
            </button>
          </section>
          <aside className={collapsed ? "closed" : ""}>
            <button
              className="glass collapse"
              aria-label={collapsed ? "Mostra previsioni" : "Chiudi previsioni"}
              onClick={() => collapse(!collapsed)}
            >
              {collapsed ? (
                <>
                  <CalendarDays />
                  Previsioni
                </>
              ) : (
                <ChevronUp />
              )}
            </button>
            {!collapsed && (
              <Forecast
                rows={rows.filter(
                  (r) =>
                    date(r.d) === date(list[start].d) || r.d >= list[start].d,
                )}
                onDay={chooseDay}
                open={open}
              />
            )}
          </aside>
          {notice && (
            <div className="glass gps-notice" role="status">
              {notice}
              <button
                aria-label="Chiudi messaggio posizione"
                onClick={() => message("")}
              >
                <X />
              </button>
            </div>
          )}
          <div className="controls">
            {!failed && (
              <>
                <button
                  className="glass compass"
                  title="Orienta a nord"
                  onClick={() => map?.north()}
                >
                  <Navigation
                    fill="#fa7564"
                    style={{
                      transform: "rotate(var(--north,80deg))",
                    }}
                  />
                </button>
                <div className="glass zoom">
                  <button aria-label="Avvicina" onClick={() => map?.zoom(0.72)}>
                    <Plus />
                  </button>
                  <button
                    aria-label="Allontana"
                    onClick={() => map?.zoom(1.38)}
                  >
                    <Minus />
                  </button>
                </div>
              </>
            )}
            <button
              className={"glass gps-button" + (fix ? " located" : "")}
              aria-label="La mia posizione"
              title="La mia posizione"
              disabled={locating || (!failed && !map)}
              aria-busy={locating}
              onClick={gps}
            >
              <LocateFixed />
            </button>
            {!failed && (
              <button
                className="glass"
                onClick={() => flatten(map?.toggle() || false)}
              >
                {flat ? "3D" : "2D"}
              </button>
            )}
          </div>
          {spec && (
            <button
              className="legend glass"
              onClick={() => {
                overlay("");
                flatten(false);
                go(area);
              }}
            >
              <X />
              {spec[0]} ·{" "}
              {value != null
                ? value.toFixed(1) + " " + spec[1]
                : "dato assente"}
              <small>
                {layer === "pop"
                  ? "IFS ENS centro"
                  : Object.keys(layers).indexOf(layer) > 10
                    ? "CAMS centro"
                    : row.obs &&
                        row.from &&
                        data.arpa.data[row.obs].hours[row.from][layer] != null
                      ? "ARPAE"
                      : "Fusion"}{" "}
                ·{" "}
                {stamp(
                  row.obs && ["t", "wind", "rh"].includes(layer)
                    ? row.from!
                    : d,
                )}
                {spatial && grid
                  ? " · punti Fusion " +
                    clock(new Date(Math.ceil(+d / 36e5) * 36e5))
                  : ""}
              </small>
            </button>
          )}
          <Timeline
            archive={archive}
            list={list}
            i={i}
            start={start}
            set={setIdx}
          />
          <footer>
            <span>
              © Comune di Bologna · © OpenStreetMap · OpenFreeMap · AWS
            </span>
            <button onClick={() => open(details)}>
              Open-Meteo · ARPAE · Fonti e licenze
            </button>
          </footer>
          {modal && (
            <div
              className="backdrop"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) open("");
              }}
            >
              <article className="glass" role="dialog" aria-label={modal}>
                <h2>
                  {modal}
                  <button aria-label="Chiudi" onClick={() => open("")}>
                    <X />
                  </button>
                </h2>
                {modal === details ? (
                  <Details data={data} area={area} row={row} />
                ) : modal === locationTitle ? (
                  <>
                    <label>
                      <Search />
                      <input
                        autoFocus
                        placeholder="Cerca zona o monumento"
                        value={search}
                        onChange={(e) => query(e.target.value)}
                      />
                    </label>
                    {areas
                      .map(([n], k) => ({ n, k }))
                      .sort(
                        (a, b) => +stars.includes(b.k) - +stars.includes(a.k),
                      )
                      .filter(({ n }) =>
                        n.toLowerCase().includes(search.toLowerCase()),
                      )
                      .map(({ n, k }) => (
                        <div key={k} className="option">
                          <button onClick={() => go(k)}>{n}</button>
                          <button
                            aria-label={"Preferiti " + n}
                            onClick={() => {
                              const s = stars.includes(k)
                                ? stars.filter((j) => k !== j)
                                : [...stars, k];
                              save(s);
                              localStorage.setItem("stars", JSON.stringify(s));
                            }}
                          >
                            <Star
                              fill={stars.includes(k) ? "#ffbf50" : "none"}
                            />
                          </button>
                        </div>
                      ))}
                    <h3>Luoghi</h3>
                    {places
                      .filter(([n]) =>
                        n.toLowerCase().includes(search.toLowerCase()),
                      )
                      .map(([n, a, b]) => (
                        <button
                          className="option"
                          key={n}
                          onClick={() => {
                            const [x, z] = xy(a, b);
                            go(nearest(x, z), [x, z]);
                          }}
                        >
                          {n}
                        </button>
                      ))}
                  </>
                ) : modal === "Radar ARPAE" ? (
                  <Radar data={data.radar.data} area={area} />
                ) : modal === levels ? (
                  <>
                    {data.radar && (
                      <button
                        className="option active"
                        onClick={() => open("Radar ARPAE")}
                      >
                        Radar ARPAE · precipitazioni <span>↗</span>
                      </button>
                    )}
                    <p>
                      I punti colorati mostrano le stime orarie per zona. Il
                      colore sfumato è solo indicativo. Tocca di nuovo per
                      disattivare.
                    </p>
                    {Object.entries(layers).map(([k, [name, u]]) => (
                      <button
                        className={"option " + (layer === k ? "active" : "")}
                        key={k}
                        onClick={() => {
                          if (k === layer) go(area);
                          else overlay(k);
                          open("");
                        }}
                      >
                        {name}
                        <span>
                          {v[k] == null ? "—" : v[k].toFixed(1) + " " + u}
                        </span>
                      </button>
                    ))}
                    <h3>Allerte · Bologna C2</h3>
                    {Object.entries<string>(data.alerts?.data || {})
                      .filter(([k]) => k === "C2")
                      .map(([k, val]) => (
                        <p key={k}>
                          {k} ·{" "}
                          {val
                            .split(",")
                            .filter((s) => !/:green|:white/.test(s))
                            .join(", ")
                            .replaceAll(":yellow", " gialla")
                            .replaceAll(":red", " rossa")
                            .replaceAll(":orange", " arancione") ||
                            "Nessun colore di allerta nel feed"}{" "}
                          · {stamp(data.alerts.updated)}
                        </p>
                      ))}
                    <a
                      href="https://allertameteo.regione.emilia-romagna.it/"
                      target="_blank"
                    >
                      Verifica il bollettino ufficiale
                    </a>
                    <a
                      href="https://radar.protezionecivile.it/"
                      target="_blank"
                    >
                      Radar Protezione Civile ↗
                    </a>
                  </>
                ) : modal === settings ? (
                  <>
                    <Install settings />
                    <button
                      className="option"
                      onClick={() => {
                        map?.quality(!lite);
                        quality(!lite);
                      }}
                    >
                      Grafica leggera <b>{lite ? "Sì" : "No"}</b>
                    </button>
                    <button
                      className="option"
                      onClick={() => {
                        go(area);
                        setFix(undefined);
                        message("");
                      }}
                    >
                      Ricentra la zona e rimuovi il punto GPS
                    </button>
                    <button className="option" onClick={() => labels(!pins)}>
                      Luoghi sulla mappa <b>{pins ? "Sì" : "No"}</b>
                    </button>
                    <p>
                      Trascina per spostarti. Usa la rotella per lo zoom e il
                      tasto destro per ruotare o inclinare la vista. Sul
                      telefono trascina con un dito e tocca due volte per
                      avvicinarti. Con due dita allarga o stringi per lo zoom,
                      ruota per cambiare direzione e scorri in verticale per
                      inclinare la vista.
                    </p>
                    <p>
                      Alba {clock(sun.sunrise)} · Tramonto {clock(sun.sunset)} ·
                      Ora di Bologna
                    </p>
                    <button className="option" onClick={() => open(details)}>
                      {details}
                    </button>
                    <button
                      className="option"
                      onClick={() => open("Vita all’aperto")}
                    >
                      Vita all’aperto
                    </button>
                  </>
                ) : (
                  <Advice rows={list.slice(Math.max(start + 1, i))} />
                )}
              </article>
            </div>
          )}
        </>
      ) : (
        <button
          aria-label="Mostra interfaccia"
          className="glass restore"
          onClick={() => hide(false)}
        >
          <Minimize />
        </button>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");
