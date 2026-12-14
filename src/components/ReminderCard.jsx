import { useEffect, useState } from 'react';
import { DAYS, pushBlocker, loadReminder, saveReminder, turnOffReminder, testReminder } from '../push.js';

const BLOCKED = {
  demo: 'O lembrete funciona com a sua conta. No modo demonstração ele fica desligado.',
  'ios-browser': 'No iPhone, o lembrete só funciona com o Evolufit instalado na tela de início (iOS 16.4 ou mais novo). Instale logo abaixo e abra pelo ícone.',
  unsupported: 'Este navegador não recebe notificações. Tente pelo Chrome, ou instale o app.',
  denied: 'As notificações do Evolufit estão bloqueadas. Libere nas configurações do navegador ou do celular e volte aqui.',
};

// Arredonda para 5 minutos, que é o intervalo em que o servidor confere os lembretes.
function round5(t) {
  const [h, m] = (t || '19:00').split(':').map(Number);
  const total = Math.round((h * 60 + m) / 5) * 5 % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function Bell() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export default function ReminderCard() {
  const [blocker, setBlocker] = useState(pushBlocker());
  const [saved, setSaved] = useState(undefined); // undefined = carregando, null = sem lembrete
  const [time, setTime] = useState('19:00');
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState({ text: '', error: false });

  useEffect(() => {
    if (blocker) { setSaved(null); return; }
    loadReminder()
      .then((r) => {
        setSaved(r);
        if (r) { setTime(r.time); setDays(r.days); }
      })
      .catch(() => setSaved(null));
  }, [blocker]);

  const toggleDay = (n) => setDays((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n].sort()));
  const say = (text, error = false) => setMsg({ text, error });

  async function onSave() {
    if (!days.length) return say('Escolha pelo menos um dia.', true);
    setBusy('save'); say('');
    try {
      const t = round5(time);
      await saveReminder({ time: t, days });
      setTime(t);
      setSaved({ time: t, days, enabled: true });
      setOpen(false);
      say(`Pronto. Você vai ser lembrado às ${t}.`);
    } catch (e) {
      if (e.code === 'DENIED') setBlocker(pushBlocker());
      say(e.code === 'DENIED' || e.code === 'SERVER' ? e.message : 'Não consegui salvar o lembrete. Tente de novo.', true);
    } finally {
      setBusy('');
    }
  }

  async function onOff() {
    setBusy('off'); say('');
    try {
      await turnOffReminder();
      setSaved(null);
      setOpen(false);
      say('Lembrete desligado.');
    } catch {
      say('Não consegui desligar. Tente de novo.', true);
    } finally {
      setBusy('');
    }
  }

  async function onTest() {
    setBusy('test'); say('');
    try {
      await testReminder();
      say('Teste enviado. A notificação deve chegar em alguns segundos.');
    } catch (e) {
      say(e.message, true);
    } finally {
      setBusy('');
    }
  }

  const summary = saved
    ? `${saved.days.length === 7 ? 'Todos os dias' : DAYS.filter((d) => saved.days.includes(d.n)).map((d) => d.label).join(', ')} às ${saved.time}`
    : 'Desligado';

  return (
    <section className="card reminder-card" aria-labelledby="rem-title">
      <div className="reminder-head">
        <span className="reminder-icon"><Bell /></span>
        <span className="stack-0 grow-min">
          <span id="rem-title" className="strong">Lembrete de treino</span>
          <span className={`small ${saved ? 'accent' : 'muted'}`}>{blocker ? 'Indisponível neste aparelho' : saved === undefined ? 'Carregando…' : summary}</span>
        </span>
        {!blocker && saved !== undefined && !open && (
          <button type="button" className="btn-small" onClick={() => { setOpen(true); say(''); }}>
            {saved ? 'Editar' : 'Ligar'}
          </button>
        )}
      </div>

      {blocker && <p className="muted small">{BLOCKED[blocker]}</p>}

      {open && (
        <div className="reminder-form">
          <div className="field">
            <label htmlFor="rem-time">Horário</label>
            <input id="rem-time" type="time" step="300" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <div className="field">
            <span className="field-label">Dias</span>
            <div className="day-chips" role="group" aria-label="Dias da semana">
              {DAYS.map((d) => (
                <button key={d.n} type="button" className={`day-chip ${days.includes(d.n) ? 'on' : ''}`} aria-pressed={days.includes(d.n)} onClick={() => toggleDay(d.n)}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <p className="muted small">Se você já tiver treinado no dia, o Evolufit não manda o lembrete.</p>
          <div className="reminder-actions">
            <button type="button" className="btn btn-primary" disabled={!!busy} onClick={onSave}>{busy === 'save' ? 'Salvando…' : 'Salvar lembrete'}</button>
            <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => { setOpen(false); say(''); if (saved) { setTime(saved.time); setDays(saved.days); } }}>Cancelar</button>
          </div>
        </div>
      )}

      {saved && !open && (
        <div className="reminder-actions">
          <button type="button" className="btn-small" disabled={!!busy} onClick={onTest}>{busy === 'test' ? 'Enviando…' : 'Enviar teste'}</button>
          <button type="button" className="btn-small btn-small-ghost" disabled={!!busy} onClick={onOff}>{busy === 'off' ? 'Desligando…' : 'Desligar'}</button>
        </div>
      )}

      {msg.text && <p className={`msg small ${msg.error ? 'error' : ''}`} role={msg.error ? 'alert' : 'status'}>{msg.text}</p>}
    </section>
  );
}
