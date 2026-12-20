import { useState } from 'react';
import Sheet from './Sheet.jsx';
import { generatePlanAI } from '../data.js';
import { generateLocal } from '../generator.js';

export const QUESTIONS = [
  { key: 'objetivo', label: 'Quais são os seus objetivos?', multi: true, max: 3, options: ['Hipertrofia', 'Força', 'Emagrecimento', 'Definição', 'Condicionamento', 'Resistência', 'Saúde e mobilidade'] },
  { key: 'nivel', label: 'Qual é o seu nível?', options: ['Iniciante', 'Intermediário', 'Avançado'] },
  { key: 'dias', label: 'Quantos dias por semana?', options: [2, 3, 4, 5, 6] },
  { key: 'minutos', label: 'Quanto tempo por treino?', options: [30, 45, 60, 90], fmt: (v) => `${v} min` },
  { key: 'equipamento', label: 'Onde você treina?', options: ['Academia completa', 'Halteres em casa', 'Só peso do corpo'] },
  { key: 'foco', label: 'Quer dar foco em algo?', multi: true, max: 3, none: 'Equilibrado', options: ['Equilibrado', 'Parte de cima', 'Pernas e glúteos', 'Braços', 'Abdômen'] },
];

// Respostas antigas eram um texto só; as novas podem ser uma lista.
export const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
export const joinPt = (list) => (list.length <= 1 ? list[0] || '' : `${list.slice(0, -1).join(', ')} e ${list[list.length - 1]}`);
export const isChosen = (q, value, option) => (q.multi ? asList(value).includes(option) : value === option);

// Marca ou desmarca uma opção. Nas perguntas de várias escolhas, sempre fica pelo menos uma.
export function toggleAnswer(q, value, option) {
  if (!q.multi) return option;
  const cur = asList(value);
  if (q.none && option === q.none) return [q.none];
  if (cur.includes(option)) {
    const next = cur.filter((o) => o !== option);
    return next.length ? next : q.none ? [q.none] : cur;
  }
  const next = [...cur.filter((o) => o !== q.none), option];
  return next.length > (q.max || 99) ? next.slice(1) : next;
}

export const DEFAULTS = { objetivo: ['Hipertrofia'], nivel: 'Iniciante', dias: 3, minutos: 60, equipamento: 'Academia completa', foco: ['Equilibrado'], observacoes: '' };

export function Sparkle({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </svg>
  );
}

/** Plano montado (pela IA ou pelas regras do app), para revisar antes de salvar. */
export function PlanPreview({ plan, note }) {
  return (
    <>
      <div className="stack-4">
        <span className="tag ai-tag">{plan.local ? 'Plano automático' : <><Sparkle size={14} /> Feito pela IA</>}</span>
        <span className="h2">{plan.nome_plano}</span>
        <p className="muted small">{plan.resumo}</p>
      </div>
      {note && <p className="msg info small">{note}</p>}
      {plan.treinos.map((t) => (
        <section key={t.nome} className="card ai-workout">
          <span className="strong">{t.nome}</span>
          <ol className="ai-ex">
            {t.exercicios.map((e, i) => (
              <li key={i} className={e.superserie_com_proximo ? 'ss' : ''}>
                <span className="grow-min">{e.nome}</span>
                <span className="muted small nowrap">
                  {e.series}×{e.reps}{e.aquecimento ? ' · +aquec.' : ''}{e.drop_na_ultima ? ' · drop' : ''}{e.superserie_com_proximo ? ' · supersérie' : ''}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {plan.dicas?.length > 0 && (
        <ul className="ai-tips">
          {plan.dicas.map((d) => <li key={d} className="small">{d}</li>)}
        </ul>
      )}
    </>
  );
}

export default function AIBuilder({ onClose, onSave, busy }) {
  const [a, setA] = useState(DEFAULTS);
  const [step, setStep] = useState('form'); // form | loading | plan
  const [plan, setPlan] = useState(null);
  const [note, setNote] = useState('');

  async function generate(e) {
    e?.preventDefault();
    setStep('loading');
    setNote('');
    try {
      setPlan(await generatePlanAI(a));
    } catch (err) {
      // Sem IA (modo demonstração ou fora do ar): monta pelas regras do app.
      setPlan(generateLocal(a));
      setNote(err.code === 'NO_AI'
        ? 'A IA não está ligada neste ambiente, então este plano foi montado pelas regras do Evolufit.'
        : `${err.message} Montamos um plano pelas regras do Evolufit enquanto isso.`);
    }
    setStep('plan');
  }

  return (
    <Sheet title={step === 'plan' ? 'Seu plano' : 'Montar treino com IA'} onClose={onClose}>
      {step === 'form' && (
        <form className="ai-form" onSubmit={generate}>
          <p className="muted small">Responda em poucos toques e a IA monta uma divisão completa, com séries, repetições e descanso, usando os exercícios da biblioteca.</p>
          {QUESTIONS.map((q) => (
            <fieldset key={q.key} className="ai-q">
              <legend className="strong">{q.label}{q.multi && <span className="muted small ai-multi"> Escolha até {q.max}</span>}</legend>
              <div className="ai-opts">
                {q.options.map((o) => (
                  <button key={o} type="button" className={`chip-f${isChosen(q, a[q.key], o) ? ' on' : ''}`} aria-pressed={isChosen(q, a[q.key], o)} onClick={() => setA({ ...a, [q.key]: toggleAnswer(q, a[q.key], o) })}>
                    {q.fmt ? q.fmt(o) : o}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="field">
            <label htmlFor="ai-obs">Algo que a IA deve saber? <span className="muted">(opcional)</span></label>
            <textarea id="ai-obs" rows={3} maxLength={300} placeholder="Ex.: tenho dor no ombro direito, gosto de treinar com halteres" value={a.observacoes} onChange={(e) => setA({ ...a, observacoes: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary"><Sparkle /> Gerar meu treino</button>
        </form>
      )}

      {step === 'loading' && (
        <div className="ai-loading" role="status">
          <div className="spinner" aria-hidden="true" />
          <span className="strong">Montando o seu treino…</span>
          <span className="muted small">A IA está escolhendo exercícios, séries e descanso. Leva uns segundos.</span>
        </div>
      )}

      {step === 'plan' && plan && (
        <>
          <PlanPreview plan={plan} note={note} />
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onSave(plan)}>
            {busy ? 'Salvando…' : `Salvar ${plan.treinos.length} ${plan.treinos.length === 1 ? 'treino' : 'treinos'}`}
          </button>
          <div className="row-between">
            <button type="button" className="link-btn" onClick={() => setStep('form')}>Mudar respostas</button>
            <button type="button" className="link-btn" onClick={generate}>Gerar outro</button>
          </div>
          <p className="muted small">A IA pode errar. Ajuste cargas e exercícios ao seu corpo e, se tiver dor ou lesão, fale com um profissional.</p>
        </>
      )}
    </Sheet>
  );
}
