import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
const android = /Android/i.test(navigator.userAgent);
const standalone = matchMedia("(display-mode: standalone)");
const snooze = "bolometeo.installLater";
let pending: InstallEvent | undefined;
let installed = standalone.matches;
const notify = () => window.dispatchEvent(new Event("installstatus"));
window.addEventListener("beforeinstallprompt", (event) => {
  if (!android || installed) return;
  event.preventDefault();
  pending = event as InstallEvent;
  notify();
});
window.addEventListener("appinstalled", () => {
  installed = true;
  pending = undefined;
  notify();
});
function canOffer() {
  if (!android || installed || standalone.matches) return false;
  try {
    return Number(localStorage.getItem(snooze) || 0) < Date.now();
  } catch {
    return true;
  }
}
export function Install({ settings = false }: { settings?: boolean }) {
  const [show, setShow] = useState(false);
  const [native, setNative] = useState(!!pending);
  const [help, setHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!android) return;
    const sync = () => {
      setNative(!!pending);
      setShow(canOffer());
    };
    window.addEventListener("installstatus", sync);
    standalone.addEventListener("change", sync);
    const timer = setTimeout(sync, 900);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("installstatus", sync);
      standalone.removeEventListener("change", sync);
    };
  }, []);
  function dismiss() {
    setShow(false);
    setHelp(false);
    try {
      localStorage.setItem(snooze, String(Date.now() + 7 * 86400000));
    } catch {}
  }
  async function install() {
    const ev = pending;
    if (!ev) {
      setHelp(!help);
      return;
    }
    pending = undefined;
    setBusy(true);
    try {
      await ev.prompt();
      const result = await ev.userChoice;
      if (result.outcome === "accepted") installed = true;
      dismiss();
    } catch {
      setHelp(true);
    } finally {
      setBusy(false);
      notify();
    }
  }
  if (!android || installed || standalone.matches || (!settings && !show))
    return null;
  const instructions = (
    <p>
      In Chrome apri il menu ⋮, scegli “Aggiungi a schermata Home” e poi
      “Installa”. Se sei in un browser integrato, apri prima il sito in Chrome.
    </p>
  );
  if (settings)
    return (
      <>
        <button className="option" disabled={busy} onClick={install}>
          Installa BOLOMETEO <Download />
        </button>
        {help && instructions}
      </>
    );
  return (
    <section className="install glass" aria-label="Installa BOLOMETEO">
      <img src="./icon.png" alt="" width="43" height="43" />
      <div>
        <strong>Vuoi installare BOLOMETEO?</strong>
        <p>Apri il meteo di Bologna dalla schermata Home.</p>
      </div>
      <button aria-label="Chiudi invito" onClick={dismiss}>
        <X />
      </button>
      {help && instructions}
      <div className="installActions">
        <button onClick={dismiss}>Più tardi</button>
        <button disabled={busy} onClick={install}>
          <Download />
          {native ? "Installa" : "Come installare"}
        </button>
      </div>
    </section>
  );
}
