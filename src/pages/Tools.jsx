import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listAllSessions, toNumber } from '../data.js';
import { estimate1RM, PERCENTS, percentOf, bestLifts } from '../calc.js';
import PlateCalc from '../components/PlateCalc.jsx';

const fmt = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });

function OneRM({ onPlates }) {
  const [kg, setKg] = useState('');
  const [reps, setReps] = useState('');
  const [name, setName] = useState('');
  const [lifts, setLifts] = useState(null);

  useEffect(() => {
    listAllSessions().then((s) => setLifts(bestLifts(s).slice(0, 8))).catch(() => setLifts([]));
  }, []);

  const oneRM = estimate1RM(toNumber(kg), toNumber(reps));
  const fill = (l) => {
    setKg(fmt(l.kg));
    setReps(String(l.reps));
    setName(l.name);
  };

  return (
    <div className="stack-16">
      <p className="muted small">
        Coloque uma série que você fez até perto da falha. O Evolufit estima quanto você levantaria em 1 repetição máxima (1RM) e quanto usar para cada número de repetições.
      </p>
      <div className="form-row">
        <div className="field">
          <label htmlFor="rm-kg">Carga (kg)</label>
          <input id="rm-kg" inputMode="decimal" placeholder="Ex.: 80" value={kg} onChange={(e) => { setKg(e.target.value.replace(/[^\d.,]/g, '')); setName(''); }} />
        </div>
        <div className="field">
          <label htmlFor="rm-reps">Repetições</label>
          <input id="rm-reps" inputMode="numeric" placeholder="Ex.: 8" value={reps} onChange={(e) => { setReps(e.target.value.replace(/\D/g, '').slice(0, 2)); setName(''); }} />
        </div>
      </div>

      {oneRM ? (
        <section className="card stack-12" aria-live="polite">
          <div className="rm-hero">
            <span className="label-up">{name ? `1RM estimado · ${name}` : 'Seu 1RM estimado'}</span>
            <span className="rm-value">{fmt(oneRM)} <small>kg</small></span>
            {toNumber(reps) > 10 && <span className="muted small">Com mais de 10 repetições a estimativa fica menos precisa.</span>}
          </div>
          <table className="rm-table">
            <thead>
              <tr><th scope="col">% do 1RM</th><th scope="col">Carga</th><th scope="col">Repetições</th><th scope="col"><span className="sr-only">Anilhas</span></th></tr>
            </thead>
            <tbody>
              {PERCENTS.map((p) => (
                <tr key={p.pct}>
                  <td>{p.pct}%</td>
                  <td className="mono">{fmt(percentOf(oneRM, p.pct))} kg</td>
                  <td className="muted">{p.reps}</td>
                  <td>
                    <button type="button" className="link-btn small-link" onClick={() => onPlates(percentOf(oneRM, p.pct))} aria-label={`Ver anilhas para ${fmt(percentOf(oneRM, p.pct))} kg`}>
                      Anilhas
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        (kg || reps) && <p className="muted small">Preencha a carga e as repetições (de 1 a 30).</p>
      )}

      <section className="stack-8">
        <h2 className="label-up">Seus melhores levantamentos</h2>
        {lifts === null ? (
          <div className="center-pad"><div className="spinner" aria-label="Carregando" /></div>
        ) : lifts.length ? (
          <ul className="list lift-list">
            {lifts.map((l) => (
              <li key={l.name}>
                <button type="button" className="lift-row" onClick={() => fill(l)}>
                  <span className="grow-min stack-0">
                    <span className="strong ellipsis">{l.name}</span>
                    <span className="muted small">Melhor série: {fmt(l.kg)} kg × {l.reps}</span>
                  </span>
                  <span className="lift-rm"><span className="mono">{fmt(l.oneRM)}</span> <small className="muted">kg 1RM</small></span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">Termine alguns treinos e seus melhores levantamentos aparecem aqui, com o 1RM de cada um.</p>
        )}
      </section>
    </div>
  );
}

export default function Tools() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('aba') === 'anilhas' ? 'anilhas' : '1rm';
  const plateKg = params.get('kg') || '';

  const go = (aba, kg) => setParams(kg ? { aba, kg: String(kg) } : { aba }, { replace: true });

  return (
    <main className="screen">
      <div className="row-between">
        <Link to="/app/evolucao" className="icon-btn" aria-label="Voltar para Evolução">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
      </div>
      <h1 className="title">Calculadoras</h1>

      <div className="segmented two" role="tablist" aria-label="Calculadora">
        <button type="button" role="tab" aria-selected={tab === '1rm'} className={tab === '1rm' ? 'on' : ''} onClick={() => go('1rm')}>Carga máxima (1RM)</button>
        <button type="button" role="tab" aria-selected={tab === 'anilhas'} className={tab === 'anilhas' ? 'on' : ''} onClick={() => go('anilhas')}>Anilhas</button>
      </div>

      {tab === '1rm' ? <OneRM onPlates={(kg) => go('anilhas', kg)} /> : <PlateCalc key={plateKg} initialKg={plateKg} />}
    </main>
  );
}
