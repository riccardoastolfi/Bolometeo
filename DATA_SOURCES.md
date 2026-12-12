# Registro delle fonti

Controlli del 12 dicembre 2026 UTC, punto 44,494 N 11,343 E. «Risponde» indica un controllo puntuale, senza garanzia di continuità. Le griglie sono nominali e le frequenze indicative. Il dato orario può derivare da interpolazione del distributore. Le effettive scadenze dipendono da corsa, campo, latenza e servizio.

## Modelli distinti

[Forecast API](https://open-meteo.com/en/docs) · [ICON-2I](https://open-meteo.com/en/docs/italia-meteo-arpae-api) · [Condizioni](https://open-meteo.com/en/terms) · [Quote](https://open-meteo.com/en/pricing). CC BY 4.0, servizio pubblico non commerciale senza SLA. Limiti nominali free 600/min, 5.000/h, 10.000/giorno, 300.000/mese. Il costo può essere ponderato per località, modelli, periodo e campi. Non moltiplicare il polling per singolo utente. Il job richiede tre gruppi di punti a intervalli di almeno sei ore e solo il centro interroga tutti i modelli.

|Produttore e identificatore|Griglia circa|Cadenza nominale|Ore T valide su 384 richieste|Uso|
|---|---:|---|---:|---|
|ItaliaMeteo ARPAE italia_meteo_arpae_icon_2i|2 km|12 h|73|16 zone|
|ECMWF ecmwf_ifs|9 km|6–12 h|361|16 zone e riferimento|
|ECMWF ecmwf_aifs025_single|25 km|6–12 h|366|centro|
|DWD icon_global|13 km|6–12 h|181|centro|
|DWD icon_eu|7 km|3–6 h|121|centro|
|NOAA gfs_global|13 km, distribuzione dipendente dal campo|6 h|384|16 zone|
|Météo-France meteofrance_arpege_europe|11 km|6 h|103|centro|
|Météo-France meteofrance_arome_france|2,5 km|3–6 h|55|16 zone|
|MeteoSvizzera meteoswiss_icon_ch2|2,1 km|3–6 h|121|centro|

Il conteggio parte da mezzanotte UTC. Non equivale al numero di ore residue dall'apertura. La distribuzione della stessa corsa tramite un secondo servizio non genera un altro voto. I modelli della stessa famiglia possono avere errori correlati. La risposta multi-modello espone una sola coordinata, insufficiente a identificare la cella nativa di ciascuna serie.

## Altri connettori

|Fonte e licenza|Cadenza, scala e periodo|Accesso e stato|
|---|---|---|
|[ECMWF ENS](https://open-meteo.com/en/docs/ensemble-api) via Open-Meteo, CC BY 4.0|circa 25 km in uscita, fino a 15 giorni, 12 h nel job|risponde, 51 serie al centro, stessa politica free|
|[Historical Forecast](https://open-meteo.com/en/docs/historical-forecast-api), CC BY 4.0|griglia per modello, archivio composito|richiesta ICON-EU del 1–2 novembre riuscita, solo diagnostica. Usare archive=AAAA-MM-GG per un giorno|
|[CAMS Europa](https://open-meteo.com/en/docs/air-quality-api), condizioni Copernicus e Open-Meteo|circa 11 km, acquisizione 12 h su 5 giorni|risponde, AQI UE, PM, NO₂ e graminacee quando disponibili, stessa quota|
|[ARPAE](https://dati.arpae.it/explore/dataset/meteo-dati-osservati-recenti/), CC BY 4.0|stazioni puntuali, intervalli variabili anche 15 min, osservazioni provvisorie|[JSONL](https://dati-simc.arpae.it/opendata/osservati/meteo/realtime/realtime.jsonl) utilizzato. [Archivio](https://dati-simc.arpae.it/opendata/osservati/meteo/storico/) mensile, HEAD novembre riuscita, opzione arpa=AAAA-MM. Quota numerica non indicata, job 30 min|
|[ARPAE ZLR](https://dati.arpae.it/explore/dataset/meteo-radar/), CC BY 4.0|1 km, circa 5–10 min, ultime 7 scansioni entro 2 h|[ODIM](https://dati-simc.arpae.it/opendata/radar/zlr/) verificato, indici pubblici e file incrementali, job ogni 30 min, quota non dichiarata|
|[Allerta regionale](https://allertameteo.regione.emilia-romagna.it/web/bologna)|zona C2 verificata sulla pagina comunale, stato corrente, interrogazione 30 min|[feed](https://allertameteo.regione.emilia-romagna.it/o/api/allerta/get-stato-allerta) JSON leggibile, nessuno SLA o licenza specifica confermati per il feed. Riporta categorie e rinvia al bollettino ufficiale|
|[MET Norway](https://api.met.no/doc/TermsOfService), CC BY 4.0|Locationforecast compact, circa 9 km fuori dalla Scandinavia, fino a circa 10 giorni|risposta verificata su Bologna, confronto indipendente dalla fusione perché può includere IFS. Sotto 20 req/s, una richiesta ogni 6 ore solo dal job con User-Agent identificativo. Nessuna richiesta dal browser|
|[NASA POWER](https://power.larc.nasa.gov/)|giornaliero storico T2M, circa 0,5° × 0,625°|risposta verificata per dicembre 2025, opzione power=AAAAMMGG, solo contesto. Attribuire NASA POWER, richieste singole|

Le opzioni manuali si passano a `python scripts/weather.py`. Non pubblicare per errore grandi archivi mensili. Gli orari in interfaccia sono italiani. Il campione incluso può precedere l'ora di consultazione.

## Valutazione delle alternative

|Servizio|Dati e disponibilità|Decisione|
|---|---|---|
|[Agenzia ItaliaMeteo](https://dati.agenziaitaliameteo.it/) e [Meteohub](https://meteohub.agenziaitaliameteo.it/)|portali raggiunti, accesso, licenza e quote per prodotto o profilo|ICON-2I già integrato, nessun altro feed radar o nowcast validato per accesso anonimo continuativo|
|[ECMWF Open Data](https://data.ecmwf.int/forecasts/)|indice operativo, CC BY 4.0 per open data, GRIB fino a 15 giorni|stesse famiglie IFS/AIFS, nessun duplicato|
|[DWD Open Data](https://opendata.dwd.de/weather/nwp/)|indice raggiunto, attribuzione DWD, GRIB per run|ICON già coperto, download più oneroso|
|[NOAA NOMADS](https://nomads.ncep.noaa.gov/)|GFS fino a 16 giorni, dati federali generalmente di pubblico dominio, accesso regolato, indice GFS HTTP 502 nella prova|GFS via distributore|
|[Copernicus CDS](https://cds.climate.copernicus.eu/)|portale operativo, licenza per prodotto, account e accettazione termini, richieste in coda|ERA5 è rianalisi. Stagionali mensili grossolane, manca calibrazione locale a 30 giorni|
|[EUMETSAT](https://api.eumetsat.int/data/browse/1.0.0/collections)|catalogo raggiunto, prodotti satellitari anche suborari, politiche per collezione e token|nessun prodotto autonomo di precipitazione validato|
|[Meteostat](https://dev.meteostat.net/)|stazioni storiche orarie e giornaliere, condizioni per dataset, precedente indice bulk provato HTTP 404|preferenza per stazioni regionali con codifica esplicita|
|[OpenWeather](https://openweathermap.org/price)|piani e quote dipendenti da chiave e licenza proprietaria|nessun modello aggiuntivo identificato con diritti di redistribuzione paragonabili|
|[Protezione Civile](https://radar.protezionecivile.it/)|il percorso lastPathByType/SRI ha restituito HTML oppure HTTP 403 sul dominio API|collegamento ufficiale e alternativa ARPAE|
|[RainViewer](https://www.rainviewer.com/api.html)|manifest e PNG verificati, zoom massimo 7, uso personale/educativo, credito richiesto, nessun frame futuro nella prova|preferenza per ARPAE regionale in dBZ|
|Reti urbane e amatoriali|sensori puntuali, schermature, intervalli e licenze eterogenei|nessun feed ulteriore con metadati, riuso e controllo qualità sufficientemente verificati|

## Territorio

Le licenze e gli URL sono in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Export CTC, alberi, OpenFreeMap z13 e Terrarium z11 scaricati. La CTC contiene 65.721 record. Non tutte le quote sono valorizzate. [Bologna 3D Open Repository](https://opendata.comune.bologna.it/explore/dataset/bologna-3d-open-repository/) ha restituito 36 record, con scene storiche e archivi Blender, tra cui BolognaMedievale per le torri. Mancano verifiche di epoca, georeferenziazione e corrispondenza contemporanea per le singole mesh. Nessuna è stata dichiarata fedele o incorporata. Non sono stati verificati ulteriori servizi regionali di terreno ad alta risoluzione. La cartografia si rigenera trimestralmente, senza interrogazioni GIS esterne durante la navigazione.
