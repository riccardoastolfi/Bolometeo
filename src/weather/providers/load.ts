import { read } from "../../lib/data";
export async function collect(area: number) {
  const result: any = {};
  const optional = await read("weather/optional").catch(() => []);
  await Promise.all(
    ["models", "radar", "arpa", "ens", "air", "alerts", ...optional].map(
      async (name) => {
        try {
          result[name] = await read(
            "weather/" + name + (name === "models" ? area : "") + ".json",
          );
        } catch {
          if (name === "models") throw Error("Previsioni non disponibili");
        }
      },
    ),
  );
  return result;
}
