import { Row, resolution, rank } from "../weather/fusion";
import { clock, date, fmt } from "../lib/data";
import { layers } from "../weather/layers";
export const stamp = (x: string | Date) => {
  const d = new Date(x);
  return date(d) + " · " + clock(d);
};
export function Details({
  data,
  row,
  area,
}: {
  data: any;
  row: Row;
  area: number;
}) {
  const raw = Object.entries(row.raw),
    t = raw.map(([, r]) => r.t);
  const station = rank(data.arpa?.data || {}, area, Date.now());
  const met = data.met?.data,
    alt =
      met?.values[
        new Date(Math.ceil(+row.d / 36e5) * 36e5).toISOString().slice(0, 16) +
          "Z"
      ];
  return (
    <>
      <p>
        {stamp(row.d)} · {row.obs ? "ARPAE " + row.obs : "Previsione oraria"}
      </p>
      {row.obs && (
        <p>
          Misura del {stamp(row.from!)}. Variabili osservate ·{" "}
          {Object.keys(data.arpa.data[row.obs].hours[row.from!])
            .map((k) => layers[k]?.[0] || "Pioggia 15 min")
            .join(", ")}
          . Le altre grandezze disponibili sono modellistiche.
        </p>
      )}
      <div className="grid">
        {Object.entries(layers).map(([k, [name, u]]) => (
          <div key={k}>
            {name}
            <b>{row.v[k] != null ? row.v[k].toFixed(1) + " " + u : "—"}</b>
          </div>
        ))}
      </div>
      {raw.length > 0 && (
        <>
          <h3>BOLOMETEO Fusion Engine</h3>
          <p>
            Temperatura aggregata {row.aggregate?.toFixed(1)} °C · Scarto tra
            estremi {(Math.max(...t) - Math.min(...t)).toFixed(1)} °C ·
            Correzione locale {(row.correction || 0).toFixed(1)} °C
          </p>
          <table>
            <thead>
              <tr>
                <th>Modello</th>
                <th>Griglia</th>
                <th>°C</th>
                <th>Peso T</th>
                <th>mm</th>
              </tr>
            </thead>
            <tbody>
              {raw.map(([name, r]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>~{resolution[name]} km</td>
                  <td>{r.t.toFixed(1)}</td>
                  <td>{(100 * row.weights[name]).toFixed(1)}%</td>
                  <td>{r.rain ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Open-Meteo · ora intera UTC successiva per la vista attuale. Griglie
            nominali, anche più grandi del quartiere. Le icone giornaliere
            descrivono il mezzogiorno. Estremi sulle ore disponibili.
          </p>
          {row.ens && (
            <p>
              IFS ENS · Bologna centro · {row.ens[3]} membri. P10–P90{" "}
              {row.ens[0]}° / {row.ens[1]}°. Pioggia ≥ 0,1 mm nell’ora
              precedente · {row.ens[2]}% dei membri, frequenza non calibrata.
            </p>
          )}
          {alt != null && (
            <p>
              MET Norway · confronto per il centro {alt} °C, emissione{" "}
              {stamp(met.run)}.
            </p>
          )}
        </>
      )}
      <h3>Centraline ARPAE</h3>
      {Object.entries<any>(data.arpa?.data || {})
        .filter(
          ([, s]) =>
            Object.values<any>(s.hours).some((v) => v.rain15 != null) &&
            !Object.values<any>(s.hours).some((v) => v.t != null),
        )
        .map(([n, s]) => {
          const time = Object.keys(s.hours)
            .filter((k) => s.hours[k].rain15 != null)
            .sort()
            .at(-1)!;
          return (
            <p key={n}>
              {n} · {stamp(time)} · {s.hours[time].rain15} mm/15 min
            </p>
          );
        })}
      {station.map(({ name, key, s, dist }) => (
        <p key={name}>
          {name} · {dist.toFixed(1)} km · {s.z} m<br />
          {stamp(key)} · {s.hours[key].t} °C · {s.hours[key].rain15 ?? "—"}{" "}
          mm/15 min
        </p>
      ))}
      <h3>Ultima acquisizione</h3>
      {Object.entries({
        models: "Open-Meteo",
        arpa: "ARPAE",
        ens: "ECMWF ENS",
        air: "CAMS via Open-Meteo",
        radar: "Radar ARPAE",
        alerts: "Allerta Emilia-Romagna",
        met: "MET Norway",
      }).map(([k, n]) => (
        <p key={k}>
          {n} ·{" "}
          {data[k]
            ? stamp(data[k].updated) +
              " · " +
              Math.max(
                0,
                Math.floor((Date.now() - Date.parse(data[k].updated)) / 6e4),
              ) +
              " min fa · " +
              (data[k].origin || "GitHub Pages")
            : "non disponibile"}
        </p>
      ))}
      <h3>Verifica storica</h3>
      {data.scores?.data?.rain && (
        <p>
          Pioggia · n {data.scores.data.rain.n} · Brier{" "}
          {data.scores.data.rain.brier.toFixed(3)} · eventi corretti{" "}
          {(data.scores.data.rain.accuracy * 100).toFixed(1)}%
        </p>
      )}
      {data.scores?.data?.temp ? (
        Object.entries<any>(data.scores.data.temp).map(([k, v]) => (
          <p key={k}>
            {k} ·{" "}
            {typeof v === "string"
              ? v
              : `n ${v.n} · MAE ${v.mae} · RMSE ${v.rmse} · bias ${v.bias} °C`}
          </p>
        ))
      ) : (
        <p>
          Campione insufficiente. Pesi sperimentali, nessun vantaggio dimostrato
          rispetto a IFS.
        </p>
      )}
      <p>
        Effetti atmosferici e luci indicative. Volumi CTC © Comune di Bologna CC
        BY 4.0 · © OpenStreetMap ODbL via OpenFreeMap · Terrarium AWS · dati
        meteo Open-Meteo CC BY 4.0, ARPAE e relativi produttori.
      </p>
      <a href="./LICENZE.txt" target="_blank">
        Licenze del software
      </a>
      <a href="./THIRD_PARTY_NOTICES.md" target="_blank">
        Attribuzioni e licenze dei dati
      </a>
    </>
  );
}
export function Advice({ rows }: { rows: Row[] }) {
  const span = rows.slice(0, 48).filter((r) => r.v.rain != null);
  const hour = (r: Row) => +fmt(r.d, { hour: "2-digit" });
  const dry = span.filter(
    (r) => r.v.rain < 0.1 && r.v.wind < 25 && hour(r) >= 8 && hour(r) < 19,
  );
  const best = (temp: number, max: number) =>
    dry
      .filter((r) => r.v.wind < max)
      .sort((a, b) => Math.abs(a.v.t - temp) - Math.abs(b.v.t - temp))[0];
  const first = span.find((r) => r.v.rain < 0.1);
  const air = span
    .filter((r) => r.v.european_aqi != null)
    .sort((a, b) => a.v.european_aqi - b.v.european_aqi)[0];
  const morning = span.filter(
    (r) =>
      date(r.d) !== date(rows[0].d) &&
      hour(r) >= 6 &&
      hour(r) < 10 &&
      date(r.d) === date(new Date(+rows[0].d + 86400000)),
  );
  return (
    <>
      <p>
        Prossime 48 ore · modello della zona selezionata. Per le attività
        cerchiamo ore tra le 8 e le 19 con meno di 0,1 mm e temperatura più
        vicina all’obiettivo.
      </p>
      {(
        [
          ["Prima ora asciutta", first],
          ["Uscire · 20 °C, vento <25 km/h", best(20, 25)],
          ["Correre · 14 °C, vento <20 km/h", best(14, 20)],
          ["In bici · 18 °C, vento <16 km/h", best(18, 16)],
          ["Passeggiare · 17 °C, vento <18 km/h", best(17, 18)],
          ["Aria migliore · minimo AQI del centro", air],
        ] as const
      ).map(([k, r]) => (
        <p key={k}>
          {k}
          <br />
          <b>{r ? stamp(r.d) : "Nessuna ora utile nei dati"}</b>
        </p>
      ))}
      <p>
        Nebbia domattina ·{" "}
        {!morning.length
          ? "dati insufficienti"
          : morning.some((r) => [45, 48].includes(r.v.code))
            ? "indicata"
            : "non segnalata dai codici meteo"}
      </p>
      <p>Tragitto · pioggia prevista nella zona</p>
      {span.slice(0, 2).map((r) => (
        <p key={+r.d}>
          {stamp(r.d)} · {r.v.rain.toFixed(2)} mm/h
        </p>
      ))}
      <p>
        Per i colli seleziona San Luca o Colli bolognesi. Verifica le allerte
        prima di uscire.
      </p>
    </>
  );
}
