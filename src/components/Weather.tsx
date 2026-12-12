import { useId } from "react";
export function condition(c: number) {
  return c == null
    ? "Osservazione"
    : c >= 95
      ? "Temporale"
      : c >= 85 || (c >= 71 && c <= 77)
        ? "Neve"
        : c >= 80
          ? "Rovesci"
          : c >= 61
            ? "Pioggia"
            : c >= 51
              ? "Pioviggine"
              : c >= 45
                ? "Nebbia"
                : c === 3
                  ? "Coperto"
                  : c === 2
                    ? "Parzialmente nuvoloso"
                    : c === 1
                      ? "Poco nuvoloso"
                      : "Sereno";
}
export function Weather({
  code: c,
  night = false,
  size = 28,
}: {
  code: number;
  night?: boolean;
  size?: number;
}) {
  const id = useId();
  const snow = (c >= 85 && c < 95) || (c >= 71 && c < 80);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-label={condition(c)}
      className="weather"
    >
      <defs>
        <linearGradient id={id} x2=".28" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#abbfdf" />
        </linearGradient>
        <radialGradient id={id + "s"} cx=".32" cy=".2" r=".8">
          <stop stopColor="#fff392" />
          <stop offset="1" stopColor="#ffae32" />
        </radialGradient>
      </defs>
      {c == null ? (
        <text x="20" y="40" fill="white">
          —
        </text>
      ) : (
        <>
          {(c < 3 || c === 45 || c === 48) && (
            <g transform={c > 0 ? "translate(0,-2) scale(.8)" : ""}>
              {night ? (
                <path d="M37 6A26 26 0 1 0 58 40Q22 45 37 6" fill="#ffdf94" />
              ) : (
                <>
                  <circle cx="32" cy="32" r="18" fill={"url(#" + id + "s)"} />
                  {Array.from({ length: 8 }, (_, i) => (
                    <path
                      key={i}
                      d="M32 4v5"
                      stroke="#ffca4c"
                      strokeWidth="4"
                      strokeLinecap="round"
                      transform={"rotate(" + i * 45 + " 32 32)"}
                    />
                  ))}
                </>
              )}
            </g>
          )}
          {c > 0 && (
            <path
              transform={
                c < 3 ? "translate(9 12) scale(.86)" : "translate(0 -5)"
              }
              d="M15 50a12 12 0 0 1-1-24A18 18 0 0 1 48 26a12 12 0 1 1 1 24Z"
              fill={"url(#" + id + ")"}
            />
          )}
          {c >= 95 ? (
            <path fill="#ffc956" d="M32 35h10L32 47h7L24 63l5-13h-7z" />
          ) : c >= 51 ? (
            [19, 32, 45].map((x, i) =>
              snow ? (
                <circle key={x} cx={x} cy="54" r="4" fill="white" />
              ) : (
                <path
                  key={x}
                  stroke="#65c6ff"
                  strokeLinecap="round"
                  strokeWidth="5"
                  d={`M${x} 49l-4 ${i === 1 ? 10 : 6}`}
                />
              ),
            )
          ) : (
            c >= 45 && (
              <path
                stroke="#dbe8ff"
                strokeWidth="4"
                strokeLinecap="round"
                d="M10 51h36M23 58h31"
              />
            )
          )}
        </>
      )}
    </svg>
  );
}
