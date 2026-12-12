import { useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChartNoAxesCombined,
  CloudSun,
} from "lucide-react";
import { Row } from "../weather/fusion";
import { date, fmt } from "../lib/data";
import { Weather } from "./Weather";
export function days(rows: Row[]) {
  const grouped = new Map<string, Row[]>();
  for (const row of rows) {
    const key = date(row.d);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(row);
  }
  return Array.from(grouped.values()).map((group) => {
    const temps = group.map((r) => r.v.t);
    const noon =
      group.find((r) => fmt(r.d, { hour: "2-digit" }) === "12") || group[0];
    return { noon, min: Math.min(...temps), max: Math.max(...temps), group };
  });
}
export function Forecast({
  rows,
  onDay,
  open,
}: {
  rows: Row[];
  onDay: (key: string) => void;
  open: (s: string) => void;
}) {
  const [long, set] = useState(false);
  const all = days(rows).slice(0, long ? 15 : 7);
  const min = Math.min(...all.map((x) => x.min)),
    span = Math.max(...all.map((x) => x.max)) - min || 1;
  return (
    <>
      <div className="glass forecast">
        <div className="title">
          <CalendarDays size={18} />
          Previsioni
          <button onClick={() => set(!long)}>
            {long ? 15 : 7} giorni <ChevronDown size={14} />
          </button>
        </div>
        <div className="week">
          {all.map(({ noon, min: l, max: h }, i) => (
            <button
              className="day"
              key={+noon.d}
              onClick={() => onDay(date(noon.d))}
            >
              <span>
                {i === 0 && date(noon.d) === date(new Date())
                  ? "Oggi"
                  : fmt(noon.d, { weekday: "short" }) +
                    " " +
                    fmt(noon.d, { day: "numeric" })}
              </span>
              <Weather code={noon.v.code} />
              <small>{Math.round(l)}°</small>
              <i>
                <b
                  style={{
                    left: ((l - min) * 100) / span + "%",
                    width: ((h - l) * 100) / span + "%",
                  }}
                />
              </i>
              <strong>{Math.round(h)}°</strong>
            </button>
          ))}
        </div>
        <button className="foot" onClick={() => open("Dentro la previsione")}>
          <ChartNoAxesCombined size={18} />
          Dentro la previsione
          <ChevronRight size={17} />
        </button>
      </div>
      <button className="glass life" onClick={() => open("Vita all’aperto")}>
        <CloudSun size={21} />
        Vita all’aperto
        <ChevronRight size={17} />
      </button>
    </>
  );
}
