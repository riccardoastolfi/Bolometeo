import { useEffect, useRef } from "react";
import { RecordData } from "../../weather/fusion";
export function Particles({
  v,
  wind,
  bearing,
}: {
  v: RecordData;
  wind: boolean;
  bearing: { current: number };
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    const snow =
      (v.code >= 71 && v.code < 78) || v.code === 85 || v.code === 86;
    const rain = v.rain ?? v.rain15;
    if (!wind && !(rain > 0.04) && !snow && !(v.code >= 95)) return;
    const pts = Array.from(
      { length: wind ? 130 : Math.min(800, 60 + (rain || 0) * 130) },
      () => [Math.random(), Math.random(), Math.random() + 0.4],
    );
    let frame = 0,
      prev = 0;
    function paint(t: number) {
      frame = requestAnimationFrame(paint);
      if (t - prev < 30) return;
      prev = t;
      const w = innerWidth,
        h = innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      } else ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = snow ? "#fff" : "#c3e7ffaa";
      const a = ((v.dir || 0) * Math.PI) / 180 + bearing.current;
      for (const p of pts) {
        const dx =
            Math.sin(a) * (v.wind || 0) * 0.24 +
            (snow ? Math.sin(t * 0.002 + p[2] * 6) : 0),
          dy = wind ? -Math.cos(a) * (v.wind || 0) * 0.24 : snow ? 1.5 : 14;
        p[0] = (1 + p[0] + (dx * p[2]) / w) % 1;
        p[1] = (1 + p[1] + (dy * p[2]) / h) % 1;
        ctx.globalAlpha = wind ? 0.45 : snow ? 0.8 : 0.35;
        ctx.lineWidth = snow ? 3 : 1;
        ctx.beginPath();
        ctx.moveTo(p[0] * w, p[1] * h);
        ctx.lineTo(
          p[0] * w + dx * (wind ? 6 : 1),
          p[1] * h + dy * (wind ? 6 : 1),
        );
        ctx.stroke();
      }
      if (v.code >= 95 && t % 9200 < 100) {
        ctx.fillStyle = "#ffffff35";
        ctx.fillRect(0, 0, w, h);
      }
    }
    frame = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [v, wind, bearing]);
  return <canvas className="effects" ref={ref} />;
}
