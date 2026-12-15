import { Link } from 'react-router-dom';
import { usePlan, planState, FEATURES } from '../plan.jsx';

export function ProBadge() {
  return <span className="pro-badge" aria-label="Recurso do Pro">PRO</span>;
}

export const LockIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);

// Cartão de cadeado: explica o recurso e leva para a tela de planos.
export function ProLock({ feature, compact = false }) {
  const f = FEATURES[feature];
  const { plan } = usePlan();
  const st = planState(plan);
  return (
    <section className={`card pro-lock${compact ? ' compact' : ''}`} aria-label={`${f.title}: recurso do Pro`}>
      <span className="pro-lock-icon"><LockIcon size={22} /></span>
      <div className="stack-4">
        <span className="strong">{f.title} <ProBadge /></span>
        <span className="muted small">{f.desc}</span>
        {st.trialEnded && <span className="small">Seu teste grátis acabou. Assine para continuar usando.</span>}
      </div>
      <Link to={`/app/pro?de=${feature}`} className="btn btn-primary">Conhecer o Pro</Link>
    </section>
  );
}

/** Mostra o conteúdo para quem é Pro; para os outros, o cadeado. */
export default function ProGate({ feature, children, compact }) {
  const { plan } = usePlan();
  if (planState(plan).pro) return children;
  return <ProLock feature={feature} compact={compact} />;
}
