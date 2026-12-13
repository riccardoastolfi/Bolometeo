# BOLOMETEO

[Apri BOLOMETEO](https://bolometeo.vercel.app/) · [Sito di riserva](https://riccardoastolfi.github.io/Bolometeo/)

Gemello atmosferico sperimentale di Bologna. La città è costruita a partire da 54.720 volumi della Carta Tecnica Comunale con quota utilizzabile. I dati inclusi sono una fotografia datata. La data di acquisizione compare nell'interfaccia. Il progetto è destinato a usi non commerciali e non è un servizio di allertamento.

![Vista del centro di Bologna](docs/desktop.jpg)

## Avvio

Con Node 24, npm e Python 3.12 dalla radice del progetto

```sh
npm ci
npm test
npm run dev
```

Per una prova statica eseguire `npm run build` e `npm run preview`. Aprire il link del server locale, anche per la PWA. L'apertura diretta del file HTML non supporta i caricamenti e il service worker. Con Chromium installato si può eseguire `URL=http://localhost:4173/ npm run browser`. La variabile CHROME permette di cambiare l'eseguibile.

## Sito principale su Vercel

Vercel compila il ramo main con Vite e Node 24. Il comando in vercel.json sposta gli snapshot inclusi nel repository in archivio per lasciare libero il percorso weather. Le richieste a quel percorso vengono inoltrate ai file pubblicati da GitHub Actions su GitHub Pages. I dati si aggiornano senza una nuova build Vercel. Il service worker conserva le ultime risposte disponibili per la consultazione offline.
Su *.vercel.app la funzione Python api/live controlla su richiesta le fonti scadute. Scadenze indicative in minuti per radar (5), ARPAE e allerte (15), aria (60), modelli per zona (180) ed ensemble (360). Il pulsante di aggiornamento rispetta la cache condivisa. La frequenza dipende anche dalle pubblicazioni dei fornitori e dalle quote gratuite. GitHub Pages funziona autonomamente con gli snapshot delle Actions.

Per un fork, adattare gli indirizzi in vercel.json e in questo documento prima del deploy. Il sito Pages rimane autonomo.

## Pubblicazione su GitHub Pages

1. Caricare il contenuto del repository su un repository pubblico GitHub, ramo main.
2. In Settings → Pages scegliere GitHub Actions e abilitare i workflow del repository.
3. Eseguire BOLOMETEO in Actions. Dopo il primo deploy la pagina è disponibile all'URL indicato dal job. I percorsi relativi supportano le pagine di progetto.

Il workflow aggiorna i dati, esegue test e build e distribuisce dist senza commettere snapshot. I runner standard sono gratuiti per i repository pubblici secondo le condizioni GitHub. I cron possono accumulare ritardo o essere sospesi per inattività. La cache Actions può essere espulsa. Conservare separatamente lo storico se occorre continuità per la ricerca.

## Aggiornamento locale

```sh
python -m pip install -r scripts/requirements.txt
python scripts/weather.py
python scripts/radar.py
node scripts/aggregate.ts
python scripts/verify.py daily
```

Per MET Norway impostare CONTACT a un URL pubblico del progetto con informazioni di contatto oppure a un indirizzo di contatto valido. Il job Pages usa l'URL del repository pubblico. Il client interroga soltanto file della propria origine. Per rigenerare il territorio usare `python scripts/city.py` e `python scripts/assets.py` in un ambiente pulito con rete. Il primo script riusa eventuali download in /tmp. Il workflow Cartografia trimestrale genera un artefatto per il controllo editoriale prima della sostituzione.

## Uso

Il mirino “La mia posizione” richiede una singola lettura della posizione del dispositivo. Il punto blu resta per cinque minuti. Per aggiornare la posizione tocca di nuovo il mirino. Il meteo è quello della zona più vicina. Le coordinate precise restano in memoria nel browser. Il caricamento dei tasselli cartografici e dei file meteo può indicare la zona approssimativa al servizio di hosting.

Su Android, apri il sito principale in Chrome. Il primo avvio propone l’installazione. Se Chrome non fornisce il pulsante nativo, segui la guida nel riquadro. “Più tardi” sospende l’invito per sette giorni. Puoi riaprirlo dalle impostazioni. GitHub Actions controlla osservazioni e radar ogni 15 minuti, salvo ritardi del servizio.


- Seleziona Bologna per cercare un quartiere, un monumento o contrassegnare una zona preferita. Un clic sulla città associa il punto al centro di zona più vicino.
- Trascina la mappa, usa la rotella e trascina con il pulsante destro per ruotare e inclinare. Sul telefono trascina con un dito o tocca due volte per ingrandire. Con due dita pizzica per lo zoom, ruota per orientarti e scorri in verticale per inclinare la vista. La bussola orienta a nord. La vista 2D usa la camera zenitale.
- Scegli un giorno, scorri le ore, avvia la riproduzione o torna alle osservazioni con l'icona della cronologia. In Livelli trovi radar, allerte e grandezze atmosferiche. In Impostazioni puoi nascondere le etichette o ridurre la qualità.
- In produzione il browser può installare la PWA via HTTPS. La cache permette di riaprire i file già visitati. Per le emergenze consultare [Allerta Meteo Emilia-Romagna](https://allertameteo.regione.emilia-romagna.it/).

## Documentazione

[Architettura](ARCHITECTURE.md) · [Registro delle fonti](DATA_SOURCES.md) · [Metodo](METHODOLOGY.md) · [Licenze](THIRD_PARTY_NOTICES.md) · [Roadmap e limiti](ROADMAP.md)

Il codice originale è MIT. Le licenze dei dati e dei componenti terzi rimangono separate.
