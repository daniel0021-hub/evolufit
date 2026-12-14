import { useEffect, useState } from 'react';

const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export default function InstallApp() {
  const [canPrompt, setCanPrompt] = useState(Boolean(window.__installPrompt));
  const [installed, setInstalled] = useState(isStandalone());
  const [showIOS, setShowIOS] = useState(false);

  useEffect(() => {
    const on = () => setCanPrompt(true);
    const done = () => setInstalled(true);
    window.addEventListener('evolufit-installable', on);
    window.addEventListener('appinstalled', done);
    return () => {
      window.removeEventListener('evolufit-installable', on);
      window.removeEventListener('appinstalled', done);
    };
  }, []);

  if (installed) {
    return (
      <section className="card install-card">
        <span className="strong">App instalado</span>
        <span className="muted small">Você está usando o Evolufit como app.</span>
      </section>
    );
  }

  async function install() {
    if (window.__installPrompt) {
      window.__installPrompt.prompt();
      const { outcome } = await window.__installPrompt.userChoice;
      window.__installPrompt = null;
      setCanPrompt(false);
      if (outcome === 'accepted') setInstalled(true);
    } else {
      setShowIOS((v) => !v);
    }
  }

  return (
    <section className="card install-card">
      <div className="row-left">
        <img src="/apple-touch-icon.png" alt="" width="48" height="48" className="app-icon" />
        <span className="grow-min stack-0">
          <span className="strong">Instalar o Evolufit</span>
          <span className="muted small">Ícone na tela inicial, tela cheia e abre mais rápido.</span>
        </span>
      </div>
      <button type="button" className="btn btn-primary" onClick={install} aria-expanded={!canPrompt ? showIOS : undefined}>
        {canPrompt ? 'Instalar app' : 'Como instalar'}
      </button>
      {showIOS && (
        <ol className="steps">
          {isIOS() ? (
            <>
              <li>Abra este site no <strong>Safari</strong>.</li>
              <li>Toque em <strong>Compartilhar</strong> <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="ícone de compartilhar"><path d="M12 3v12M8 7l4-4 4 4" /><path d="M5 12v8h14v-8" /></svg> na barra de baixo.</li>
              <li>Escolha <strong>Adicionar à Tela de Início</strong> e toque em <strong>Adicionar</strong>.</li>
            </>
          ) : (
            <>
              <li>Abra este site no <strong>Chrome</strong>.</li>
              <li>Toque no menu <strong>⋮</strong> no canto de cima.</li>
              <li>Escolha <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
            </>
          )}
        </ol>
      )}
    </section>
  );
}
