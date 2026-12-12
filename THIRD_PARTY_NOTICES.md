# Attribuzioni

La licenza MIT si applica al codice originale BOLOMETEO. Per il riutilizzo dei dati consultare i termini originali. Le elaborazioni e gli eventuali errori di questo progetto sono responsabilità dei suoi autori. Nessun produttore ha approvato il servizio.

## Cartografia

- © Comune di Bologna, [Carta Tecnica Comunale, edifici volumetrici](https://opendata.comune.bologna.it/explore/dataset/c_a944ctc_edifici_pl/) e [Alberi, manutenzioni](https://opendata.comune.bologna.it/explore/dataset/alberi-manutenzioni/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Selezione, conversione di coordinate, arrotondamento, tassellazione, estrusione e rasterizzazione.
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), dati tramite [OpenFreeMap](https://openfreemap.org/), schema [OpenMapTiles](https://openmaptiles.org/). La componente stradale e idrografica derivata è disponibile con [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). In ogni JSON gzip di public/city con nome i_j, il terzo elemento contiene la base derivata [tipo, punti]. Il codice scripts/city.py ne descrive l'estrazione. Il raster bologna.png è un'opera prodotta da questi dati.
- Terrarium da [AWS Open Data Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), Mapzen, Tilezen, contributori e fonti [elencate nel progetto](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), incluso SRTM NASA/USGS. Quote ricampionate e filtrate. Le licenze dipendono dalla fonte originaria.

## Meteorologia

- Dati distribuiti da [Open-Meteo](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), servizio gratuito destinato all'uso non commerciale. Elaborazioni BOLOMETEO su dati di ItaliaMeteo e ARPAE, ECMWF (IFS, AIFS, ENS), Deutscher Wetterdienst, NOAA/NCEP, Météo-France ed Ufficio federale di meteorologia e climatologia MeteoSvizzera. I contributi ECMWF sono stati modificati. ECMWF non risponde delle modifiche.
- Contiene informazioni modificate del Copernicus Atmosphere Monitoring Service (CAMS) 2026 via [Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api). Né Commissione europea né ECMWF sono responsabili dell'uso.
- © ARPAE Emilia-Romagna, [osservazioni recenti](https://dati.arpae.it/explore/dataset/meteo-dati-osservati-recenti/) e [radar](https://dati.arpae.it/explore/dataset/meteo-radar/), CC BY 4.0. Ritaglio, conversioni, riproiezione e stime derivate.
- [Allerta Meteo Emilia-Romagna](https://allertameteo.regione.emilia-romagna.it/), ARPAE e Agenzia regionale per la sicurezza territoriale e la protezione civile. Rinvio alla fonte per l'interpretazione e la validità ufficiale.
- Quando disponibile, MET Norway, [Locationforecast](https://api.met.no/weatherapi/locationforecast/2.0/documentation), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), estrazione della temperatura per confronto.
- Opzionale, NASA POWER Project, NASA Langley Research Center, dato di contesto separato.

## Software

React e React DOM, Scheduler, Three.js e relativi contributori (MIT), SunCalc (BSD), Lucide (ISC e MIT per le parti derivate da Feather), Inter (SIL Open Font License). I testi di licenza sono raccolti in LICENZE.txt nella pubblicazione e in public/LICENZE.txt nei sorgenti. Gli strumenti di compilazione e di elaborazione mantengono le licenze dei rispettivi pacchetti.
