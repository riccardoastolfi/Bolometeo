# Architettura

## Dati e pubblicazione

La pipeline usa Python 3.12, curl e Node 24. In scripts/weather.py ogni connettore normalizza la propria risposta prima di sostituire il rispettivo JSON gzip. Le acquisizioni indipendenti possono avere età differenti. Una sorgente assente non viene trasformata in una misura nulla. Il timestamp updated indica l'inizio dell'acquisizione, distinto dall'istante di validità di ogni valore e dall'eventuale run del produttore.

I file models0…15 contengono coppie [UTC, dizionario modelli]. In data/zones.json gli indici identificano nome, latitudine, longitudine e quota indicativa. arpa conserva le serie per stazione, ens le statistiche orarie, air e met le serie di confronto. radar contiene scansioni 121 × 121 e, se possibile, una velocità. Le chiavi mancanti sono ammesse. scripts/aggregate.ts chiama il motore TypeScript usato nel browser e genera fusion per il centro e grid per i livelli. scripts/verify.py salva in .history le sole previsioni future del centro e le misure di verifica, con ritenzione di circa 94 giorni.

Il cron ai minuti 7, 22, 37 e 52 ricarica stazioni, radar e bollettino. refresh.py richiede almeno 6 ore tra modelli o richieste MET e 12 ore per ensemble e aria. Le metriche vengono ricontrollate a ogni passaggio. La cache Actions ripristina gli snapshot prima di acquisire nuovi dati. Un run fallito prima del deploy lascia la precedente pubblicazione. In assenza di cache si riparte dai file inclusi in Git. Le diverse scadenze riducono le chiamate anche se più visitatori aprono la pagina contemporaneamente.

## Interfaccia e rendering

React e Vite costruiscono un'applicazione statica. src/weather/providers legge file gzip anche quando il server ha già applicato Content-Encoding. La pagina ricontrolla le scadenze ogni 5 minuti e al ritorno in primo piano. Su Vercel api/live.py riusa i connettori Python con cache CDN e blocco per fonte per istanza. Il client seleziona lo snapshot più recente tra memoria, GitHub Pages e funzione. Il timestamp di acquisizione resta distinto da quello di osservazione. Cache Storage conserva shell, risposte e tasselli visitati. Le preferenze usano localStorage. Il componente principale sincronizza ora, provenienza, area e scena. Le icone sono SVG, i grafici giornalieri mostrano gli estremi su una scala comune.

Per gestire direttamente geometrie e shader la scena usa Three.js WebGL2. La proiezione tangente approssimata ha origine alle torri e fattori di 79.400 e 111.110 metri per grado. È destinata alla visualizzazione urbana. scripts/city.py estrae anelli ed eventuali cortili, scarta altezze mancanti, raggruppa per primo vertice su celle da 1 km e comprime i file. Il terreno Terrarium è campionato ogni 50 m e la mesh di sfondo ogni 200 m. I volumi sono appoggiati alla quota locale interpolata. I tasselli vicini sono triangolati e uniti, fino a quattro richieste simultanee. Il raggio è 1,4 o 2,7 km con margine di rilascio di 800 m. Sopra 2,1 km di distanza camera si usa una carta raster prodotta dagli stessi dati. In assenza di WebGL si usa un'immagine con collegamenti di zona.

Le luci dipendono da SunCalc, il cielo dallo shader e le precipitazioni da un canvas trasparente. Il campo di vento è uniforme e la nuvolosità viene stilizzata. Finestre, materiali, alberi e altezza dei relativi simboli sono indicativi. La posizione dei punti culturali è curata manualmente. Le geometrie comunali possono essere antecedenti a interventi edilizi recenti.

## Verifiche

Vitest controlla serie temporali, griglie, cambio d'ora e regole di aggregazione. unittest verifica metriche, volumi e quantili. tests/check.mjs esercita i percorsi interattivi in Chromium. I file di screenshot si trovano in /tmp. scripts/check_radar.py confronta coppie ODIM in /tmp denominate itspc e itgat seguite da data e ora UTC a 14 cifre ed estensione .h5.
