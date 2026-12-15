import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { isConfigured } from '../supabase.js';
import { usePlan, planState, PRICES, FEATURES, FREE_WORKOUTS, startCheckout, openPortal, confirmCheckout } from '../plan.jsx';
import { ProBadge } from '../components/ProGate.jsx';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtDate = (d) => (d ? dateFmt.format(new Date(d)) : '');

const Check = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);

const FREE_LIST = [`Até ${FREE_WORKOUTS} treinos salvos`, 'Registrar treinos sem limite', 'Cronômetro, descanso, coluna "Anterior" e RPE', 'Biblioteca e "Como fazer"', 'Histórico, peso, IMC, calculadoras e conquistas'];

function StatusCard({ st }) {
  if (st.kind === 'founder') return <p className="msg info">Você é <strong>Pro de fundador</strong>: tudo liberado, de graça, para sempre. Obrigado por estar desde o começo!</p>;
  if (st.kind === 'trial') return <p className="msg info">Teste grátis do Pro: {st.daysLeft === 1 ? 'falta 1 dia' : `faltam ${st.daysLeft} dias`} (até {fmtDate(st.end)}). Assine para não perder o acesso.</p>;
  if (st.kind === 'paid') {
    if (st.pastDue) return <p className="msg error">Não conseguimos cobrar a última mensalidade. Atualize o cartão em "Gerenciar assinatura" para continuar no Pro.</p>;
    return (
      <p className="msg info">
        Assinatura <strong>{st.plan === 'yearly' ? 'anual' : 'mensal'}</strong> ativa.{' '}
        {st.cancel ? `Cancelada: o Pro continua até ${fmtDate(st.end)}.` : `Renova em ${fmtDate(st.end)}.`}
      </p>
    );
  }
  if (st.kind === 'free') return <p className="msg info">{st.trialEnded ? 'Seu teste grátis acabou. Você está no plano grátis.' : 'Você está no plano grátis.'}</p>;
  return null;
}

export default function Pro() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { plan, refresh } = usePlan();
  const st = planState(plan);
  const [choice, setChoice] = useState('yearly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const handled = useRef(false);
  const from = FEATURES[params.get('de')];

  // Volta do Stripe: confere o pagamento e atualiza o plano.
  useEffect(() => {
    const status = params.get('status');
    if (!status || handled.current) return;
    handled.current = true;
    if (status === 'cancelado') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMsg('Pagamento não concluído. Nada foi cobrado.');
      setParams({}, { replace: true });
      return;
    }
    if (status === 'sucesso') {
      setMsg('Confirmando o pagamento…');
      const id = params.get('session_id');
      (async () => {
        try { if (id) await confirmCheckout(id); } catch { /* o aviso do Stripe também atualiza */ }
        for (let i = 0; i < 6; i++) {
          const p = await refresh();
          if (planState(p).kind === 'paid') { setMsg('Pronto! Bem-vindo ao Evolufit Pro.'); return; }
          await new Promise((r) => setTimeout(r, 2000));
        }
        setMsg('Pagamento recebido. O Pro pode levar alguns minutos para aparecer. Se não aparecer, feche e abra o app.');
      })().finally(() => setParams({}, { replace: true }));
    }
  }, [params, setParams, refresh]);

  async function go(fn) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  const canBuy = st.kind !== 'founder' && st.kind !== 'paid';

  return (
    <main className="screen pro-screen">
      <div className="row-between">
        <button type="button" className="icon-btn" aria-label="Voltar" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/app'))}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      </div>

      <div className="stack-8">
        <span className="pro-kicker"><ProBadge /> Evolufit Pro</span>
        <h1 className="title">{from ? from.title : 'Treine com tudo liberado'}</h1>
        <p className="muted">{from ? `${from.desc} Isso e muito mais no Pro.` : 'IA, gráficos, mapa de músculos, resumo do mês e treinos sem limite.'}</p>
      </div>

      {msg && <p className="msg info" role="status">{msg}</p>}
      <StatusCard st={st} />


      {canBuy && (
        <section className="stack-12" aria-label="Escolha o plano">
          <div className="plan-options" role="radiogroup" aria-label="Plano">
            {Object.values(PRICES).map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={choice === p.id} className={`plan-opt${choice === p.id ? ' on' : ''}`} onClick={() => setChoice(p.id)}>
                <span className="plan-radio" aria-hidden="true" />
                <span className="grow-min stack-0">
                  <span className="strong">{p.label} {p.save && <span className="save-pill">{p.save}</span>}</span>
                  <span className="muted small">{p.monthly}</span>
                </span>
                <span className="stack-0 plan-price">
                  <span className="strong">{p.price}</span>
                  <span className="muted small">{p.per}</span>
                </span>
              </button>
            ))}
          </div>
          {error && <p className="msg error" role="alert">{error}</p>}
          <button type="button" className="btn btn-primary" disabled={busy || !isConfigured} onClick={() => go(() => startCheckout(choice))}>
            {busy ? 'Abrindo pagamento…' : `Assinar o Pro ${choice === 'yearly' ? 'anual' : 'mensal'}`}
          </button>
          <p className="muted small center-text">
            {isConfigured ? 'Pagamento seguro pelo Stripe, no cartão. Cancele quando quiser, sem multa.' : 'No modo demonstração não há pagamento.'}
          </p>
        </section>
      )}

      {st.kind === 'paid' && (
        <>
          {error && <p className="msg error" role="alert">{error}</p>}
          <button type="button" className="btn btn-outline" disabled={busy} onClick={() => go(openPortal)}>
            {busy ? 'Abrindo…' : 'Gerenciar assinatura'}
          </button>
          <p className="muted small center-text">Trocar o cartão, ver as faturas ou cancelar.</p>
        </>
      )}

      <h2 className="h2">O que vem no Pro</h2>
      <ul className="pro-features">
        {Object.entries(FEATURES).map(([id, f]) => (
          <li key={id} className={params.get('de') === id ? 'on' : ''}>
            <span className="pro-check"><Check /></span>
            <span className="stack-0"><span className="strong">{f.title}</span><span className="muted small">{f.desc}</span></span>
          </li>
        ))}
      </ul>

      <section className="card stack-8" aria-label="O que o plano grátis inclui">
        <span className="strong">Plano grátis, para sempre</span>
        <ul className="free-list">
          {FREE_LIST.map((t) => <li key={t}><Check /> {t}</li>)}
        </ul>
      </section>
    </main>
  );
}
