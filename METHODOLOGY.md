# BOLOMETEO Fusion Engine

## Che cosa si vede

Le 16 zone sono punti rappresentativi e quote indicative in data/zones.json. Il clic seleziona il punto più vicino con una distanza metrica locale. Non si stima il meteo del singolo edificio. Il pallino numerico è il risultato per un punto, il suo alone ha solo funzione grafica. I dati CAMS e di ensemble si riferiscono al centro. La loro estensione sullo schermo non fornisce dettaglio aggiuntivo.

Le date di validità sono UTC, convertite in Europe/Rome per la visualizzazione. La vista iniziale sovrappone alle variabili modellistiche della prossima ora intera le misure effettivamente presenti dell'ultima osservazione valida. La fonte e l'ora di questa misura compaiono sotto il riepilogo. La copertura del cielo, il codice delle condizioni, le icone e la temperatura percepita sono modellistici. Le ore passate riportano solo osservazioni disponibili. Il riepilogo del giorno usa gli estremi delle ore di modello disponibili e l'icona delle 12 locali o della prima ora disponibile. Primo e ultimo giorno possono essere parziali. Oltre 7 giorni si leggano i risultati come tendenze. Non vengono estrapolati i modelli terminati.

## Misure

Il connettore esamina un raggio di 16 km. Le coordinate RMAP sono divise per 100.000. B12101 a 2 metri passa da K a °C sottraendo 273,15. B11002 passa da m/s a km/h moltiplicando per 3,6. B11001 indica la provenienza in gradi, B13003 l'umidità in percentuale. Si usa solo B13011 accumulato su 900 secondi. Le altre durate non si sommano. Limiti di plausibilità e codici di intervallo sono espliciti in scripts/weather.py. I dati recenti ARPAE possono essere successivamente rivisti.

Per ogni zona sono candidabili stazioni entro 6 km, con meno di 90 minuti di ritardo, quota entro 90 m e temperatura. Si minimizza la somma di distanza in km, differenza assoluta di quota divisa per 30, ritardo in minuti diviso per 15, penalità di 8 per la torre e 1 per l'assenza di umidità. È una regola iniziale di rappresentatività. La diagnosi non identifica automaticamente esposizione, inversioni o isole di calore.

## Fusione sperimentale

Ogni ora e variabile usa solo i valori presenti e finiti. Il peso iniziale è 1, con 1,6 per IFS. Per griglie entro 3 km vale 1 + a × exp(−h/48), dove h è il numero di ore non negative dall'acquisizione. Il parametro a vale 1,7 per pioggia e codice, 1,35 per gli altri campi tra dicembre e febbraio e 1 negli altri mesi. È un'ipotesi sul valore del dettaglio regionale a breve scadenza. Con almeno quattro campioni le temperature o percepite distanti più di 5 °C dalla mediana superiore ricevono un fattore 0,2. Si normalizzano i pesi per variabile. Si calcolano media pesata, voto pesato per il codice WMO e media circolare per la direzione.

L'innovazione termica è la differenza tra misura e previsione della prima ora intera disponibile, limitata a ±3 °C. La frazione applicata decresce linearmente fino a zero in quattro ore. Il disallineamento fino a un'ora è un limite della correzione. La quota locale entra nella scelta della stazione. Non viene aggiunto un gradiente termico universale. Nessuna correzione distinta per vegetazione o morfologia urbana senza validazione.

## Incertezza e pioggia

Il campo precipitazione è in mm nell'ora terminante all'istante indicato. Per almeno 20 membri validi, IFS ENS fornisce i percentili empirici 10 e 90 della temperatura e la frequenza dei membri con accumulo ≥ 0,1 mm. Gli indici ordinati sono la parte intera di 0,1 n e 0,9 n a partire da zero. La frequenza è arrotondata al punto percentuale e non è calibrata. L'intervallo riguarda l'ensemble, non è un intervallo di confidenza della fusione. Lo scarto fra estremi dei deterministici descrive il disaccordo. Le correlazioni tra modelli impediscono di leggere i voti come probabilità indipendenti.

## Verifica prospettica

Ogni nuova acquisizione registra per il centro previsioni ancora future fino a 24 ore, compreso il candidato Fusion prima della scelta del vincitore. I dati già osservati all'atto del salvataggio sono esclusi. Le scansioni di verifica successive usano Bologna idrografico. Per ogni ora si tiene l'ultima acquisizione salvata prima dell'evento. Questo favorisce le scadenze brevi. Il campione termico è comune a tutti i modelli. Si usa un aggiornamento a finestra mobile, a ogni data con soli errori già verificati. L'archivio Historical Forecast, ERA5 e NASA POWER restano esclusi dal calcolo dei punteggi.

Con e = previsione − osservazione, MAE è la media di |e|, RMSE la radice della media di e² e bias la media di e. Dopo 60 ore confrontabili si usa il peso 1 / max(0,35, MAE)² e si sottrae il bias del modello. Se il MAE di Fusion supera quello del migliore per più del 3%, prevale il migliore disponibile. La soglia è operativa e non dimostra significatività. Il controllo si applica alla temperatura del centro nelle prime 24 ore. Per la pioggia si richiedono quattro quarti d'ora completi, Brier = media di (p − evento)² e accuratezza = frazione di classificazioni corrette con p ≥ 0,5. IFS è il riferimento visibile a fianco del candidato. La cache non garantisce continuità archivistica.

## Radar e attività

Il radar ZLR di San Pietro Capofiume viene campionato sulla proiezione azimutale nativa con le coordinate degli angoli ODIM. Nel controllo su tre coppie simultanee SPC/GAT (20 ottobre 21:20, 15 novembre 02:40 e 22 novembre 11:15 UTC 2026) la correlazione dei pixel grezzi con righe crescenti verso nord era 0,81, 0,71 e 0,84 contro 0,33, 0,43 e 0,47 invertendo il verso. È un controllo di orientamento, senza validazione pluviometrica.

Il pannello mostra 41 km di lato. Il calcolo usa 121 km e le ultime tre scansioni distanti 4–10 minuti. Cerca traslazioni entro 1,5 km/min con almeno 100 celle ≥ 15 dBZ e coefficiente di Dice ≥ 0,65. Se le due velocità differiscono meno di 0,32 km/min e il dato ha al massimo 20 minuti, è disponibile una proiezione uniforme ogni 10 minuti fino a un'ora dalla misura. Le soglie sono prudenziali e sperimentali. Il radar non misura direttamente la pioggia al suolo. Senza supporto radar, e nella seconda ora, si consultano i modelli. Mai dedurre cielo sereno da un file assente.

Vita all'aperto applica le soglie indicate accanto a ogni consiglio. Usa le ore asciutte dalle 08 alle 18 comprese e sceglie la temperatura più vicina all'obiettivo entro il limite di vento. L'ora asciutta non implica una cessazione duratura. Le indicazioni riguardano il punto scelto e non un percorso GPS.
