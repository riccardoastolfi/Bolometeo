import { useEffect, useRef, useState } from "react";
import { stamp } from "./Details";
import { areas } from "../lib/data";
const palette = [
  "#7590ad",
  "#67cdf5",
  "#2bc998",
  "#ffe275",
  "#ff9254",
  "#f14d80",
  "#cb8aff",
];
export function Radar({ data, area }: { data: any; area: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { frames, velocity } = data;
  const last = frames.length - 1;
  const [index, show] = useState(last);
  const fresh = Math.abs(Date.now() - Date.parse(frames[last].time)) <= 1200000;
  const offset = Math.max(0, index - last) * 10;
  const frame = frames[Math.min(index, last)];
  const valid = new Date(Date.parse(frame.time) + offset * 6e4);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, 410, 410);
    for (let y = -20; y <= 20; y++)
      for (let x = -20; x <= 20; x++) {
        const r =
          frame.grid[60 + y - Math.round(offset * (velocity?.[1] || 0))]?.[
            60 + x - Math.round(offset * (velocity?.[0] || 0))
          ];
        if (r === -100) continue;
        ctx.fillStyle =
          r === -200 || r == null
            ? "#4b5360"
            : palette[Math.max(0, Math.min(6, Math.floor(r / 10)))];
        ctx.fillRect((20 + x) * 10, (20 + y) * 10, 10, 10);
      }
  }, [frame, offset]);
  const [name, lat, lon] = areas[area];
  return (
    <>
      <p>
        San Pietro Capofiume · ARPAE · 1 km
        <br />
        {offset
          ? "Estrapolazione sperimentale +" + offset + " min"
          : "Osservazione"}{" "}
        · {stamp(valid)} {!fresh && " · archivio"}
      </p>
      <div className="radar">
        <img src="./bologna.png" alt="Bologna" />
        <canvas ref={ref} width="410" height="410" />
        <b
          style={{
            left: 50 + (((lon - 11.343) * 79.4) / 41) * 100 + "%",
            top: 50 + (((44.494 - lat) * 111.11) / 41) * 100 + "%",
          }}
        >
          {name}
        </b>
        <small>Nord ↑ · raggio 10 km</small>
      </div>
      <input
        aria-label="Scansione radar"
        type="range"
        min="0"
        max={last + (fresh && velocity ? 6 : 0)}
        value={index}
        onChange={(e) => show(+e.target.value)}
      />
      <div className="scale">
        {palette.map((color, i) => (
          <span key={color} style={{ borderTop: "6px solid " + color }}>
            {i === 0 ? "&lt;10".replace("&lt;", "<") : i * 10 + "+"}
          </span>
        ))}
      </div>
      <p>
        Riflettività in dBZ · grigio per dati mancanti. Lo sfondo scuro senza
        colore indica assenza di echi rilevati. Il radar non misura la pioggia
        al suolo.
      </p>
      <p>
        {fresh && velocity
          ? "Proiezione fino a 60 minuti a moto costante. Crescita e dissoluzione delle celle escluse."
          : "Dati insufficienti o troppo vecchi per il nowcasting."}
      </p>
      <a
        href="https://dati.arpae.it/explore/dataset/meteo-radar/"
        target="_blank"
      >
        ARPAE ZLR · CC BY 4.0 ↗
      </a>
    </>
  );
}
