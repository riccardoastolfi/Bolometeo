import { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Sunrise,
  Sunset,
  History,
} from "lucide-react";
import { date, clock, fmt } from "../lib/data";
import { Weather, condition } from "./Weather";
import { Row } from "../weather/fusion";
import SunCalc from "suncalc";
export function Timeline({
  archive,
  list,
  i,
  start,
  set,
}: {
  archive: boolean;
  list: Row[];
  i: number;
  start: number;
  set: (i: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [run, play] = useState(false),
    [speed, rate] = useState(1);
  const d = list[i].d;
  useEffect(() => {
    const box = ref.current!,
      child = box.children[i] as HTMLElement;
    if (
      i === start ||
      child.offsetLeft < box.scrollLeft ||
      child.offsetLeft + child.clientWidth > box.scrollLeft + box.clientWidth
    )
      box.scrollTo({
        left: child.offsetLeft,
        behavior: run ? "smooth" : "instant",
      });
    if (run) {
      if (i === list.length - 1) {
        play(false);
        return;
      }
      const t = setTimeout(() => set(i + 1), 1800 / speed);
      return () => clearTimeout(t);
    }
  }, [i, run, speed, start, list]);
  const change = (x: number) => {
    play(false);
    set(x);
  };
  function jump(delta: number) {
    const idx = list.findIndex(
      (r, n) =>
        n >= start && date(r.d) === date(new Date(+d + delta * 86400000)),
    );
    change(idx >= 0 ? idx : delta < 0 ? 0 : list.length - 1);
  }
  return (
    <div className="glass timeline">
      <div className="timehead">
        <button
          className="play"
          aria-label={run ? "Pausa" : "Riproduci"}
          onClick={() => play(!run)}
        >
          {run ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <button
          className="speed"
          onClick={() => rate(speed === 4 ? 1 : speed * 2)}
        >
          {speed}×
        </button>
        <button aria-label="Giorno precedente" onClick={() => jump(-1)}>
          <ChevronLeft />
        </button>
        <b>
          {date(d) === date(list[start].d)
            ? archive
              ? "Archivio"
              : "Oggi"
            : fmt(d, { weekday: "short" })}
          , {date(d)}
        </b>
        <button aria-label="Giorno successivo" onClick={() => jump(1)}>
          <ChevronRight />
        </button>
        <input
          aria-label="Ora della previsione"
          type="range"
          min="0"
          max={list.length - 1}
          value={i}
          onChange={(e) => change(+e.target.value)}
        />
        {start > 0 && (
          <button
            className="history"
            title="Osservazioni precedenti"
            onClick={() => change(0)}
          >
            <History />
          </button>
        )}
        <button className="now" onClick={() => change(start)}>
          {archive ? "Inizio" : "Adesso"}
        </button>
      </div>
      <div
        className="hours"
        ref={ref}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX))
            ref.current!.scrollLeft += e.deltaY;
        }}
      >
        {list.map(({ v, d }, n) => {
          const sun = SunCalc.getTimes(d, 44.494, 11.343);
          const event = [sun.sunrise, sun.sunset].find(
            (e) => +e >= +d && +e < +d + 36e5 && n !== start,
          );
          return (
            <button
              key={n}
              aria-label={date(d) + " " + clock(d) + " " + condition(v.code)}
              onClick={() => change(n)}
              className={n === i ? "chosen" : ""}
            >
              <span>
                {n === start
                  ? archive
                    ? clock(d)
                    : "Ora"
                  : clock(d) === "00:00"
                    ? date(d)
                    : clock(d)}
              </span>
              {event ? (
                event === sun.sunrise ? (
                  <Sunrise color="#ffca69" />
                ) : (
                  <Sunset color="#ffaf6d" />
                )
              ) : (
                <Weather
                  code={v.code}
                  night={d < sun.sunrise || d > sun.sunset}
                />
              )}
              <b>{event ? clock(event) : Math.round(v.t) + "°"}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}
