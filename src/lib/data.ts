import zones from "../../data/zones.json" with { type: "json" };
export const areas = zones as [string, number, number, number][];
export const xy = (lat: number, lon: number) => [
  (lon - 11.34672) * 79400,
  (44.4942 - lat) * 111110,
];
export function nearest(x: number, z: number) {
  let best = Infinity,
    index = 0;
  areas.forEach(([, lat, lon], i) => {
    const [a, b] = xy(lat, lon),
      d = Math.hypot(x - a, z - b);
    if (d < best) {
      best = d;
      index = i;
    }
  });
  return index;
}
export async function read(file: string) {
  const r = await fetch("./" + file + ".gz", {
    cache: "no-cache",
    signal: file.startsWith("weather/")
      ? AbortSignal.timeout(10000)
      : undefined,
  });
  if (!r.ok || !r.body) throw Error(file);
  const b = await r.blob();
  return new Response(
    new Uint8Array(await b.slice(0, 1).arrayBuffer())[0] === 31
      ? b.stream().pipeThrough(new DecompressionStream("gzip"))
      : b,
  ).json();
}
export const places: [string, number, number, number][] = [
  ["Due Torri", 44.4942, 11.34672, 97],
  ["Piazza Maggiore", 44.49377, 11.343, 18],
  ["San Petronio", 44.49295, 11.34305, 48],
  ["Santo Stefano", 44.49215, 11.34895, 30],
  ["San Giacomo Maggiore", 44.4958, 11.3495, 32],
  ["San Luca", 44.4799, 11.2983, 50],
  ["Palazzo d’Accursio", 44.4939, 11.3416, 32],
  ["Palazzo Re Enzo", 44.4947, 11.3431, 30],
  ["Giardini Margherita", 44.4821, 11.3551, 10],
  ["Montagnola", 44.5031, 11.346, 12],
  ["Stazione Centrale", 44.5058, 11.3426, 21],
  ["MAMbo", 44.5022, 11.3364, 18],
  ["Certosa", 44.4965, 11.3078, 20],
  ["Stadio Dall’Ara", 44.4923, 11.3099, 20],
  ["Portico di San Luca", 44.489, 11.31, 9],
  ["San Domenico", 44.4893, 11.344, 35],
];
export const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  d.toLocaleString("it-IT", { timeZone: "Europe/Rome", ...opts });
export const clock = (d: Date) =>
  fmt(d, { hour: "2-digit", minute: "2-digit" });
export const date = (d: Date) => fmt(d, { day: "numeric", month: "short" });
