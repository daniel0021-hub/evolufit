// Primeiros passos: nome, algumas perguntas e o primeiro treino pronto.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { QUESTIONS, DEFAULTS, PlanPreview, Sparkle, isChosen, toggleAnswer } from '../components/AIBuilder.jsx';
import { getProfile, saveProfile, saveWorkout, workoutsFromPlan, generatePlanAI, setOnboarded } from '../data.js';
import { generateLocal } from '../generator.js';
import { findInLibrary } from '../library.js';
import { usePlan, planState, FREE_WORKOUTS } from '../plan.jsx';
import { traduzErro } from '../supabase.js';

// Perguntas do onboarding (uma por tela). O foco e as observações ficam para a IA completa.
const ASK = QUESTIONS.filter((q) => q.key !== 'foco');

export default function Onboarding() {
  const navigate = useNavigate();
  const st = planState(usePlan().plan);
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState('');
  const [answers, setAnswers] = useState(DEFAULTS);
  const [step, setStep] = useState(0); // 0 = nome, 1..ASK.length = perguntas, depois 'loading' | 'plan'
  const [plan, setPlan] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getProfile().then((p) => { setProfile(p); setName(p.name || ''); }).catch(() => setProfile({}));
  }, []);

  const total = ASK.length + 1;
  const q = typeof step === 'number' && step > 0 ? ASK[step - 1] : null;

  async function finishLater() {
    await setOnboarded().catch(() => {});
    navigate('/app', { replace: true });
  }

  async function saveName(e) {
    e.preventDefault();
    if (name.trim() && name.trim() !== (profile?.name || '')) {
      saveProfile({ ...profile, name: name.trim() }).catch(() => {});
    }
    setStep(1);
  }

  async function generate(final) {
    setStep('loading');
    setNote('');
    let p;
    if (st.pro) {
      try {
        p = await generatePlanAI(final);
      } catch (err) {
        p = generateLocal(final);
        setNote(err.code === 'NO_AI'
          ? 'Este plano foi montado pelas regras do Evolufit.'
          : 'A IA não respondeu agora, então montamos o plano pelas regras do Evolufit. Você pode pedir um plano da IA depois.');
      }
    } else {
      p = generateLocal(final);
    }
    if (!st.pro && p.treinos.length > FREE_WORKOUTS) {
      p = { ...p, treinos: p.treinos.slice(0, FREE_WORKOUTS) };
      setNote(`No plano grátis cabem ${FREE_WORKOUTS} treinos, então mostramos os ${FREE_WORKOUTS} primeiros.`);
    }
    setPlan(p);
    setStep('plan');
  }

  function advance(next) {
    if (step < ASK.length) setStep(step + 1);
    else generate(next);
  }

  function choose(value) {
    const next = { ...answers, [q.key]: toggleAnswer(q, answers[q.key], value) };
    setAnswers(next);
    // Pergunta de várias escolhas: espera o "Continuar".
    if (!q.multi) advance(next);
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      const created = workoutsFromPlan(plan, findInLibrary);
      for (const w of created) await saveWorkout(w);
      await setOnboarded().catch(() => {});
      navigate('/app?bemvindo=1', { replace: true });
    } catch (e) {
      setError(traduzErro(e));
      setBusy(false);
    }
  }

  const progress = typeof step === 'number' ? (step + 1) / total : 1;

  return (
    <main className="screen onboard">
      <div className="row-between">
        {typeof step === 'number' && step > 0 ? (
          <button type="button" className="icon-btn" aria-label="Voltar" onClick={() => setStep(step - 1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        ) : step === 'plan' ? (
          <button type="button" className="icon-btn" aria-label="Mudar respostas" onClick={() => setStep(1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        ) : <Logo />}
        {step !== 'loading' && (
          <button type="button" className="link-btn" onClick={finishLater}>Pular</button>
        )}
      </div>

      {typeof step === 'number' && (
        <div className="onb-progress" role="progressbar" aria-label="Progresso" aria-valuemin={0} aria-valuemax={total} aria-valuenow={step + 1}>
          <span style={{ width: `${progress * 100}%` }} />
        </div>
      )}

      {step === 0 && (
        <form className="stack-16 grow onb-step" onSubmit={saveName}>
          <h1 className="title">Bem-vindo ao Evolufit</h1>
          <p className="muted lead">Em 1 minuto a gente monta o seu primeiro treino. Para começar, como quer ser chamado?</p>
          <div className="field">
            <label htmlFor="onb-name">Seu nome</label>
            <input id="onb-name" autoComplete="given-name" placeholder="Ex.: Ana" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          {st.kind === 'trial' && (
            <p className="msg info small">Você ganhou {st.daysLeft} dias de Evolufit Pro grátis. Tudo liberado, sem cartão.</p>
          )}
          <div className="grow" />
          <button type="submit" className="btn btn-primary">Continuar</button>
        </form>
      )}

      {q && (
        <section className="stack-16 grow onb-step" aria-live="polite">
          <span className="muted small">Pergunta {step} de {ASK.length}</span>
          <h1 className="title">{q.label}</h1>
          {q.multi && <p className="muted">Pode marcar mais de um, até {q.max}.</p>}
          <div className="onb-options">
            {q.options.map((o) => (
              <button key={o} type="button" className={`onb-opt${isChosen(q, answers[q.key], o) ? ' on' : ''}`} aria-pressed={isChosen(q, answers[q.key], o)} onClick={() => choose(o)}>
                {q.fmt ? q.fmt(o) : o}
                {q.multi && <span className="onb-check" aria-hidden="true" />}
              </button>
            ))}
          </div>
          {q.multi && (
            <>
              <div className="grow" />
              <button type="button" className="btn btn-primary" onClick={() => advance(answers)}>Continuar</button>
            </>
          )}
        </section>
      )}

      {step === 'loading' && (
        <div className="ai-loading grow" role="status">
          <div className="spinner" aria-hidden="true" />
          <span className="strong">Montando o seu treino…</span>
          <span className="muted small">{st.pro ? 'A IA está escolhendo exercícios, séries e descanso. Leva uns segundos.' : 'Escolhendo exercícios, séries e descanso.'}</span>
        </div>
      )}

      {step === 'plan' && plan && (
        <section className="stack-12">
          <h1 className="title">Seu treino está pronto</h1>
          <PlanPreview plan={plan} note={note} />
          {error && <p className="msg error" role="alert">{error}</p>}
          <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
            {busy ? 'Salvando…' : <><Sparkle /> Salvar e começar</>}
          </button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => generate(answers)}>Gerar outro</button>
          <p className="muted small">Você pode mudar exercícios, séries e cargas depois. Se tiver dor ou lesão, fale com um profissional.</p>
        </section>
      )}
    </main>
  );
}
