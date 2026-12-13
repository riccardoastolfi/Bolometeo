import { read } from "../../lib/data";
type Snapshot = { updated: string; data: any; origin?: string };
const memory = new Map<string, Snapshot>();
const pending = new Map<string, Promise<Snapshot | undefined>>();
const live =
  typeof location !== "undefined" && location.hostname.endsWith(".vercel.app");
const periods: Record<string, number> = {
  models: 180,
  arpa: 15,
  alerts: 15,
  air: 60,
  radar: 5,
  ens: 360,
};
export function latest(a?: Snapshot, b?: Snapshot) {
  if (!b?.data || !Number.isFinite(Date.parse(b.updated))) return a;
  return !a || Date.parse(b.updated) > Date.parse(a.updated) ? b : a;
}
function refresh(key: string) {
  const running = pending.get(key);
  if (running) return running;
  const task = (async () => {
    try {
      const response = await fetch("./api/live?source=" + key, {
        cache: "no-cache",
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) return;
      const snapshot = await response.json();
      return { ...snapshot, origin: "Vercel" };
    } catch {
      return undefined;
    }
  })().finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}
export async function collect(
  area: number,
  update: (value: any) => void,
  force = false,
) {
  const result: any = {};
  const key = (name: string) => (name === "models" ? "models" + area : name);
  function merge(name: string, s?: Snapshot) {
    const id = key(name);
    const best = latest(memory.get(id), s);
    if (best) {
      memory.set(id, best);
      result[name] = best;
    }
  }
  const names = Object.keys(periods);
  for (const name of names) merge(name);
  function emit() {
    if (result.models) update({ ...result });
  }
  const backup = async (name: string) => {
    try {
      const s = await read("weather/" + key(name) + ".json");
      merge(name, { ...s, origin: "GitHub Pages" });
    } catch {
      /* Leave the last valid snapshot intact. */
    }
  };
  const extra = read("weather/optional")
    .then((keys) => Promise.all(keys.map(backup)))
    .catch(() => {});
  const initial = Promise.all(
    names.map(async (name) => {
      if (
        !live ||
        !result[name] ||
        force ||
        Date.now() - Date.parse(result[name].updated) > periods[name] * 60000
      )
        await backup(name);
    }),
  );
  await Promise.all([initial, extra]);
  emit();
  if (live)
    await Promise.all(
      names.map(async (name) => {
        const previous = result[name];
        if (
          !force &&
          previous &&
          Date.now() - Date.parse(previous.updated) < periods[name] * 60000
        )
          return;
        merge(name, await refresh(key(name)));
        if (previous !== result[name]) emit();
      }),
    );
  if (!result.models) throw Error("Previsioni non disponibili");
  return result;
}
