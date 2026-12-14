import { useState } from 'react';
import { PLATES, BARS, platesFor } from '../calc.js';
import { toNumber } from '../data.js';

const fmt = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const LS = 'evolufit-plates';

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(LS));
    return { bar: typeof p?.bar === 'number' ? p.bar : 20, available: Array.isArray(p?.available) && p.available.length ? p.available : PLATES.map((x) => x.kg) };
  } catch {
    return { bar: 20, available: PLATES.map((x) => x.kg) };
  }
}

// Desenho de um lado da barra, com as anilhas de dentro para fora.
function BarDrawing({ perSide }) {
  const byKg = Object.fromEntries(PLATES.map((p) => [p.kg, p]));
  return (
    <div className="bar-drawing" role="img" aria-label={perSide.length ? `Cada lado: ${perSide.map(fmt).join(' + ')} kg` : 'Barra sem anilhas'}>
      <span className="bar-shaft" />
      <span className="bar-collar" />
      {perSide.map((kg, i) => {
        const p = byKg[kg];
        return (
          <span key={i} className="plate" style={{ height: `${p.h}%`, width: `${p.w * 1.6}px`, background: p.color, color: p.text }}>
            <span className="plate-label">{fmt(kg)}</span>
          </span>
        );
      })}
      <span className="bar-sleeve" />
    </div>
  );
}

export default function PlateCalc({ initialKg = '' }) {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [target, setTarget] = useState(initialKg ? String(initialKg).replace('.', ',') : '');
  const [showPlates, setShowPlates] = useState(false);

  const save = (next) => {
    setPrefs(next);
    localStorage.setItem(LS, JSON.stringify(next));
  };
  const kg = toNumber(target);
  const res = platesFor(kg, prefs.bar, prefs.available);
  const step = (d) => setTarget(fmt(Math.max(0, (kg || prefs.bar) + d)));
  const togglePlate = (p) => {
    const has = prefs.available.includes(p);
    if (has && prefs.available.length === 1) return;
    save({ ...prefs, available: has ? prefs.available.filter((x) => x !== p) : [...prefs.available, p] });
  };

  return (
    <div className="stack-16">
      <div className="field">
        <label htmlFor="plate-target">Peso total que você quer na barra (kg)</label>
        <div className="stepper">
          <button type="button" className="icon-btn" aria-label="Menos 2,5 kg" onClick={() => step(-2.5)}>−</button>
          <input id="plate-target" inputMode="decimal" placeholder="Ex.: 80" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d.,]/g, ''))} />
          <button type="button" className="icon-btn" aria-label="Mais 2,5 kg" onClick={() => step(2.5)}>+</button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="plate-bar">Barra</label>
        <select id="plate-bar" className="select" value={prefs.bar} onChange={(e) => save({ ...prefs, bar: Number(e.target.value) })}>
          {BARS.map((b) => <option key={b.kg} value={b.kg}>{b.label}</option>)}
        </select>
      </div>

      {res ? (
        <section className="card plate-result" aria-live="polite">
          {res.belowBar ? (
            <p className="small">Só a barra já pesa {fmt(prefs.bar)} kg. Escolha um peso maior ou outra barra.</p>
          ) : (
            <>
              <BarDrawing perSide={res.perSide} />
              <div className="stack-4">
                <span className="label-up">Em cada lado</span>
                <span className="plate-sum">{res.perSide.length ? res.perSide.map(fmt).join(' + ') : 'Nenhuma anilha'}{res.perSide.length ? ' kg' : ''}</span>
                <span className="muted small">
                  {prefs.bar ? `Barra ${fmt(prefs.bar)} kg + ` : ''}{fmt(res.total - prefs.bar)} kg de anilhas = <strong className="text">{fmt(res.total)} kg</strong>
                </span>
                {res.missing > 0 && (
                  <span className="small warn-text">Não fecha exato com essas anilhas: fica {fmt(res.total)} kg ({fmt(res.missing)} kg a menos).</span>
                )}
              </div>
            </>
          )}
        </section>
      ) : (
        <p className="muted small">Digite o peso total para ver quais anilhas colocar em cada lado.</p>
      )}

      <button type="button" className="link-btn small-link" aria-expanded={showPlates} onClick={() => setShowPlates((v) => !v)}>
        {showPlates ? 'Esconder anilhas disponíveis' : 'Minha academia não tem todas as anilhas'}
      </button>
      {showPlates && (
        <div className="stack-8">
          <span className="muted small">Desmarque as que a sua academia não tem.</span>
          <div className="plate-toggles">
            {PLATES.map((p) => {
              const on = prefs.available.includes(p.kg);
              return (
                <button key={p.kg} type="button" className={`plate-toggle ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => togglePlate(p.kg)}>
                  <span className="plate-dot" style={{ background: p.color }} aria-hidden="true" />
                  {fmt(p.kg)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
