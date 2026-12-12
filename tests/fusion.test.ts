import { describe, it, expect } from "vitest";
import { fusion, timeline, rank } from "../src/weather/fusion";
import { areas, xy, nearest, clock } from "../src/lib/data";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
const load = (key: string) =>
  JSON.parse(
    gunzipSync(readFileSync("public/weather/" + key + ".json.gz")).toString(),
  );
describe("Fusion Engine", () => {
  it("tratta la direzione come variabile circolare", () => {
    const { v, weights } = fusion(
      { AROME: { dir: 359, t: 9 }, "ICON-2I": { dir: 1, t: 10 } },
      1,
      12,
    );
    expect(Math.min(v.dir, 360 - v.dir)).toBeCloseTo(0);
    expect(Object.values(weights).reduce((a, b) => a + b)).toBeCloseTo(1);
  });
  it("limita gli estremi e gestisce i campi assenti", () => {
    const { v } = fusion(
      {
        IFS: { t: 10 },
        AROME: { t: 11 },
        GFS: { t: 50 },
        ICON: { t: 10, rain: 0 },
      },
      3,
      1,
    );
    expect(v.t).toBeLessThan(13);
    expect(v.rain).toBe(0);
    expect(v.uv).toBeUndefined();
  });
  it("evita osservazioni future", () => {
    const st = {
      a: {
        lat: 44.494,
        lon: 11.343,
        z: 61,
        hours: { "2026-03-19T12:00Z": { t: 14 } },
      },
    };
    expect(rank(st, 0, Date.parse("2026-03-19T11:00Z"))).toHaveLength(0);
  });
  it("rispetta la selezione dopo validazione", () => {
    expect(
      fusion({ AROME: { t: 12 }, IFS: { t: 5 } }, 10, 5, {
        winner: "IFS",
        IFS: { n: 70, mae: 1, bias: 1 },
      }).v.t,
    ).toBe(4);
  });
  it("verifica le sedici serie pubblicate", () => {
    areas.forEach(([, a, b], i) => {
      expect(nearest(...(xy(a, b) as [number, number]))).toBe(i);
      const models = load("models" + i),
        arpa = load("arpa");
      const { list, start } = timeline(
        { models, arpa, ens: load("ens") },
        i,
        Date.parse(models.updated),
      );
      expect(list.length - start).toBeGreaterThan(168);
      expect(
        list.every(
          (r, j) => Number.isFinite(r.v.t) && (!j || r.d > list[j - 1].d),
        ),
      ).toBe(true);
      expect(Object.keys(list[start].raw).length).toBeGreaterThan(1);
    });
  });
  it("gestisce il salto di ora legale in Italia", () => {
    expect(clock(new Date("2026-03-29T01:00Z"))).toBe("03:00");
  });
});
