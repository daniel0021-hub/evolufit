import { Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { isConfigured } from '../supabase.js';

const SETS = [
  { n: 1, kg: 60, reps: 12, done: true },
  { n: 2, kg: 70, reps: 10, done: true },
  { n: 3, kg: 75, reps: 8, done: true },
  { n: 4, kg: 75, reps: 8, done: false },
];

export default function Welcome() {
  return (
    <main className="screen">
      <Logo full />

      <section className="card" aria-label="Exemplo de treino">
        <div className="card-head">
          <div>
            <div className="muted small">Treino de hoje · Peito</div>
            <div className="card-title">Supino reto</div>
          </div>
          <span className="pill">Em andamento</span>
        </div>
        <div className="sets">
          <span className="th">SÉRIE</span>
          <span className="th">CARGA</span>
          <span className="th">REPS</span>
          <span />
          {SETS.map((s) => (
            <div className="set-row" key={s.n}>
              <span className="set-n">{s.n}</span>
              <span className="cell">{s.kg} kg</span>
              <span className="cell">{s.reps}</span>
              {s.done ? (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Série concluída"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5B6068" strokeWidth="2" role="img" aria-label="Série pendente"><circle cx="12" cy="12" r="8" /></svg>
              )}
            </div>
          ))}
        </div>
        <div className="card-foot muted small">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 20l6-6 4 4 6-8" /></svg>
          +2,5 kg desde a semana passada
        </div>
      </section>

      <div className="stack-12">
        <h1 className="hero">Registre cada série.<br />Veja cada evolução.</h1>
        <p className="muted lead">Monte seus treinos com exercícios, séries e repetições em segundos.</p>
      </div>

      <div className="grow" />

      <div className="stack-12">
        <Link to="/criar-conta" className="btn btn-primary">Criar conta grátis</Link>
        <Link to="/entrar" className="btn btn-outline">Já tenho conta · Entrar</Link>
        {!isConfigured && <Link to="/app" className="btn btn-ghost">Testar sem conta</Link>}
      </div>
    </main>
  );
}
