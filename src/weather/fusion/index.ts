import { areas, date } from "../../lib/data.ts";
export type RecordData = Record<string, number>;
export type Station = {
  lat: number;
  lon: number;
  z: number;
  hours: Record<string, RecordData>;
};
export type Row = {
  d: Date;
  v: RecordData;
  raw: Record<string, RecordData>;
  weights: RecordData;
  obs?: string;
  ens?: number[];
  from?: string;
  correction?: number;
  aggregate?: number;
};
export const resolution: RecordData = {
  "ICON-2I": 2,
  IFS: 9,
  AIFS: 25,
  ICON: 13,
  "ICON-EU": 7,
  GFS: 13,
  ARPEGE: 11,
  AROME: 2.5,
  "ICON-CH2": 2.1,
};
export function fusion(
  raw: Row["raw"],
  lead: number,
  month: number,
  stats: any = {},
) {
  const v: RecordData = {},
    weights: RecordData = {};
  const entries = Object.entries(raw);
  for (const key of new Set(entries.flatMap(([, r]) => Object.keys(r)))) {
    const valid = entries.filter(([, r]) => Number.isFinite(r[key]));
    const values = valid.map(([, r]) => r[key]).sort((a, b) => a - b),
      mid = values[values.length >> 1];
    let sum = 0,
      w = 0,
      cos = 0;
    const votes: RecordData = {};
    for (const [name, r] of valid) {
      const fine = resolution[name] <= 3;
      const winter = month < 3 || month > 11;
      const skill = stats[name];
      const trained = key === "t" && skill?.n >= 60;
      let weight = trained
        ? 1 / Math.max(0.35, skill.mae) ** 2
        : fine
          ? 1 +
            (key === "rain" || key === "code" ? 1.7 : winter ? 1.35 : 1) *
              Math.exp(-Math.max(lead, 0) / 48)
          : name === "IFS"
            ? 1.6
            : 1;
      if (
        ["t", "feel"].includes(key) &&
        Math.abs(r[key] - mid) > 5 &&
        valid.length >= 4
      )
        weight *= 0.2;
      if (
        key === "t" &&
        stats.winner &&
        stats.winner !== "Fusion" &&
        raw[stats.winner]?.t != null
      )
        weight = name === stats.winner ? 1 : 0;
      if (key === "t") weights[name] = weight;
      const x = r[key] - (trained ? skill.bias : 0);
      votes[x] = (votes[x] || 0) + weight;
      sum += weight * (key === "dir" ? Math.sin((x * Math.PI) / 180) : x);
      cos += weight * Math.cos((x * Math.PI) / 180);
      w += weight;
    }
    if (!w) {
      v[key] = mid;
      continue;
    }
    if (key === "t") for (const name in weights) weights[name] /= w;
    v[key] =
      key === "code"
        ? +Object.keys(votes).sort((a, b) => votes[+b] - votes[+a])[0]
        : key === "dir"
          ? (360 + (Math.atan2(sum, cos) * 180) / Math.PI) % 360
          : sum / w;
  }
  return { v, weights };
}
export function rank(
  stations: Record<string, Station>,
  area: number,
  time: number,
) {
  const [, lat, lon, z] = areas[area];
  return Object.entries(stations)
    .flatMap(([name, s]) => {
      const dist = Math.hypot((s.lat - lat) * 111, (s.lon - lon) * 79);
      const key = Object.keys(s.hours)
        .filter((k) => s.hours[k].t != null && Date.parse(k) <= time)
        .sort()
        .at(-1);
      if (!key) return [];
      const age = (time - Date.parse(key)) / 60000;
      return [
        {
          name,
          dist,
          key,
          s,
          score:
            dist +
            Math.abs(s.z - z) / 30 +
            age / 15 +
            (name.includes("Torre") ? 8 : 0) +
            (s.hours[key].rh == null ? 1 : 0),
        },
      ];
    })
    .sort((a, b) => a.score - b.score);
}
export function timeline(data: any, area: number, now: number) {
  const a = data.arpa?.data || {},
    model = data.models,
    first = Date.parse(model.data[0][0]),
    last = Date.parse(model.data.at(-1)[0]);
  const current =
    now >= first && now <= last
      ? now
      : Math.min(last, Math.max(first, Date.parse(model.updated)));
  const site = rank(a, area, current).find(
    (r) =>
      r.dist <= 6 &&
      Math.abs(r.s.z - areas[area][3]) <= 90 &&
      current - Date.parse(r.key) < 5400000,
  );
  const rows: Row[] = model.data.map(([time, raw]: [string, Row["raw"]]) => {
    const d = new Date(time),
      lead = (+d - Date.parse(model.updated)) / 36e5;
    const { v, weights } = fusion(
      raw,
      lead,
      d.getUTCMonth() + 1,
      area === 0 && lead > 0 && lead <= 24
        ? data.scores?.data?.temp
        : undefined,
    );
    const ens = data.ens?.data[time];
    return {
      d,
      raw,
      aggregate: v.t,
      v: { ...v, ...data.air?.data[time], pop: ens?.[2] },
      weights,
      ens,
    };
  });
  const id = rows.findIndex((r) => +r.d >= current);
  if (id < 0) throw Error("Intervallo dati non valido");
  const ref = rows[id];
  const obs = site?.s.hours[site.key];
  const delta = obs ? Math.min(3, Math.max(-3, obs.t - ref.v.t)) : 0;
  const past: Row[] = site
    ? Object.entries(site.s.hours)
        .filter(
          ([k, v]) =>
            v.t != null &&
            k !== site.key &&
            Date.parse(k) < current &&
            k.endsWith(":00Z"),
        )
        .sort()
        .map(([k, v]) => ({
          d: new Date(k),
          v,
          raw: {},
          weights: {},
          obs: site.name,
          from: k,
        }))
    : [];
  const today = rows.filter((r) => date(r.d) === date(ref.d));
  for (const row of rows.slice(id)) {
    const correction = delta * Math.max(0, 1 - (+row.d - current) / 14400000);
    row.v.t += correction;
    row.aggregate = row.v.t;
    row.correction = correction;
  }
  const active = {
    ...ref,
    d: new Date(current),
    v: { ...ref.v, ...obs },
    obs: site?.name,
    from: site?.key,
  };
  const list = [
    ...past,
    active,
    ...rows.slice(id).filter((r) => +r.d > current),
  ];
  return { list, start: past.length, today, rows, site, current };
}
