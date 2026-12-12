import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { timeline } from "../src/weather/fusion/index.ts";
const load = (key: string) => {
  const file = "public/weather/" + key + ".json.gz";
  if (existsSync(file))
    return JSON.parse(gunzipSync(readFileSync(file)).toString());
};
mkdirSync(".history", { recursive: true });
const data = {
  models: load("models0"),
  arpa: load("arpa"),
  scores: load("scores"),
  ens: load("ens"),
};
const series = timeline(data, 0, Date.now());
const candidate = timeline(
  {
    ...data,
    scores: {
      data: { temp: { ...data.scores?.data?.temp, winner: "Fusion" } },
    },
  },
  0,
  Date.now(),
);
const out = Object.fromEntries(
  candidate.rows.map((r) => [r.d.toISOString().slice(0, 16) + "Z", r.v.t]),
);
writeFileSync(".history/fused.tmp", JSON.stringify(out));
writeFileSync(
  "public/weather/fusion.json.gz",
  gzipSync(
    JSON.stringify({
      updated: data.models.updated,
      data: series.rows.map((r) => [r.d, r.v]),
    }),
  ),
);
const grid = Array.from({ length: 16 }, (_, i) => {
  const models = load("models" + i);
  if (!models) return {};
  return Object.fromEntries(
    timeline({ ...data, models }, i, Date.now()).rows.map((r) => [
      r.d.toISOString().slice(0, 16),
      Object.fromEntries(
        Object.entries(r.v)
          .filter(([k, v]) => k !== "pop" && v != null)
          .map(([k, v]) => [k, Math.round(v * 10) / 10]),
      ),
    ]),
  );
});
writeFileSync(
  "public/weather/grid.json.gz",
  gzipSync(JSON.stringify({ updated: data.models.updated, data: grid })),
);
writeFileSync(
  "public/weather/optional.gz",
  gzipSync(JSON.stringify(["met", "scores"].filter((k) => !!load(k)))),
);
