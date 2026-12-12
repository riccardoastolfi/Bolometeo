import { nearest, xy } from "./data";
export type Fix = {
  lat: number;
  lon: number;
  x: number;
  z: number;
  accuracy: number;
  zone: number;
};
export function localFix(
  lat: number,
  lon: number,
  accuracy: number,
): Fix | null {
  const [x, z] = xy(lat, lon);
  if (!(x >= -10900 && x <= 6200 && z >= -7750 && z <= 5800)) return null;
  return { lat, lon, x, z, accuracy: Math.ceil(accuracy), zone: nearest(x, z) };
}
export function locate(): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext || !navigator.geolocation) {
      reject(
        new Error(
          "Posizione non disponibile. Apri il sito in un browser con HTTPS.",
        ),
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const fix = localFix(
          coords.latitude,
          coords.longitude,
          coords.accuracy,
        );
        if (fix) resolve(fix);
        else
          reject(
            new Error("La posizione rilevata è fuori dalla mappa di Bologna."),
          );
      },
      (e) =>
        reject(
          new Error(
            e.code === 1
              ? "Accesso negato. Consenti la posizione nelle impostazioni del sito e del telefono."
              : e.code === 3
                ? "Tempo scaduto. Controlla il GPS e riprova."
                : "Posizione non disponibile. Attiva la localizzazione sul telefono e riprova.",
          ),
        ),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  });
}
