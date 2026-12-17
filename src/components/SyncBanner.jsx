// Faixa no topo: avisa quando está sem internet e quando há treinos esperando para subir.
import { useEffect } from 'react';
import { useSyncStatus, clearFailed } from '../offline.js';
import { syncNow } from '../data.js';
import { isConfigured } from '../supabase.js';

const Cloud = ({ off }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.1 9.1 4.5 4.5 0 0 0 7 18z" />
    {off && <path d="M3 3l18 18" />}
  </svg>
);

export default function SyncBanner() {
  const { online, pending, syncing, failed } = useSyncStatus();

  // Quando a internet volta (ou a cada 30 s com algo na fila), envia o que ficou guardado.
  useEffect(() => {
    if (!isConfigured) return undefined;
    const go = () => syncNow().catch(() => {});
    window.addEventListener('online', go);
    const t = setInterval(() => { if (navigator.onLine) go(); }, 30000);
    go();
    return () => { window.removeEventListener('online', go); clearInterval(t); };
  }, []);

  if (!isConfigured) return null;
  const n = pending === 1 ? '1 alteração' : `${pending} alterações`;

  if (!online) {
    return (
      <div className="sync-banner off" role="status">
        <Cloud off />
        <span>Sem internet. {pending ? `${n} guardada${pending === 1 ? '' : 's'} no aparelho` : 'Pode treinar normal'}: tudo sobe quando o sinal voltar.</span>
      </div>
    );
  }
  if (pending) {
    return (
      <div className="sync-banner" role="status">
        <Cloud />
        <span>{syncing ? `Enviando ${n} para a nuvem…` : `${n} esperando para subir.`}</span>
        {!syncing && <button type="button" className="sync-btn" onClick={() => syncNow().catch(() => {})}>Enviar agora</button>}
      </div>
    );
  }
  if (failed) {
    return (
      <div className="sync-banner warn" role="alert">
        <span>{failed === 1 ? 'Uma alteração feita sem internet' : `${failed} alterações feitas sem internet`} não pôde ser salva (ex.: limite de treinos do plano grátis).</span>
        <button type="button" className="sync-btn" onClick={clearFailed}>Ok</button>
      </div>
    );
  }
  return null;
}
