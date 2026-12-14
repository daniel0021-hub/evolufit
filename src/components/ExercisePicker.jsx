import { useMemo, useState } from 'react';
import Sheet from './Sheet.jsx';
import { MUSCLES, searchLibrary } from '../library.js';

export default function ExercisePicker({ onPick, onClose }) {
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState('');
  const results = useMemo(() => searchLibrary(q, muscle), [q, muscle]);

  return (
    <Sheet title="Adicionar exercício" onClose={onClose}>
      <div className="picker-top">
      <div className="field">
        <label htmlFor="ex-search" className="sr-only">Buscar exercício</label>
        <input id="ex-search" type="search" placeholder="Buscar: supino, agachamento, polia…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      </div>
      <div className="chips" role="radiogroup" aria-label="Grupo muscular">
        <button type="button" role="radio" aria-checked={!muscle} className={`chip-f${!muscle ? ' on' : ''}`} onClick={() => setMuscle('')}>Todos</button>
        {MUSCLES.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={muscle === m} className={`chip-f${muscle === m ? ' on' : ''}`} onClick={() => setMuscle(muscle === m ? '' : m)}>{m}</button>
        ))}
      </div>
      </div>
      <ul className="pick-list">
        {results.map((e) => (
          <li key={e.name}>
            <button type="button" className="pick-row" onClick={() => onPick(e)}>
              <span className="muscle-badge" aria-hidden="true">{e.muscle.slice(0, 2)}</span>
              <span className="grow-min stack-0">
                <span className="strong">{e.name}</span>
                <span className="muted small">{e.muscle} · {e.equipment}</span>
              </span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="muted small pad">Nenhum exercício encontrado.</li>}
      </ul>
      <button type="button" className="btn btn-outline" onClick={() => onPick({ name: q.trim(), muscle: muscle || undefined, rest: 90 })}>
        {q.trim() ? `Criar "${q.trim()}"` : 'Criar exercício personalizado'}
      </button>
    </Sheet>
  );
}
