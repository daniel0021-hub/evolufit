import { Link } from 'react-router-dom';
import Sheet from './Sheet.jsx';
import { SET_TYPES, RPE_OPTIONS, RPE_HELP, KINDS, REST_OPTIONS, setLabel } from '../sets.js';
import { formatDuration } from '../data.js';


// Menu de uma série: tipo (normal, aquecimento, drop-set, falha), RPE e remover.
export function SetMenu({ exName, sets, index, showRpe, onType, onRpe, onRemove, onClose }) {
  const s = sets[index];
  const types = [{ id: undefined, short: String(sets.slice(0, index + 1).filter((x) => !x.type).length || 1), label: 'Normal', desc: 'Série de trabalho comum.' },
    ...Object.entries(SET_TYPES).map(([id, t]) => ({ id, ...t }))];
  return (
    <Sheet title={`Série ${setLabel(sets, index)} · ${exName}`} onClose={onClose}>
      <section className="stack-8" aria-label="Tipo da série">
        <h3 className="label-up">Tipo da série</h3>
        <ul className="list tight">
          {types.map((t) => {
            const disabled = t.id === 'drop' && index === 0;
            const on = (s.type || undefined) === t.id;
            return (
              <li key={t.label}>
                <button type="button" className={`menu-row${on ? ' on' : ''}`} disabled={disabled} aria-pressed={on} onClick={() => { onType(t.id); onClose(); }}>
                  <span className={`set-type static${t.id ? ` t-${t.id}` : ''}`} aria-hidden="true">{t.short}</span>
                  <span className="grow-min stack-0">
                    <span className="strong">{t.label}</span>
                    <span className="muted small">{disabled ? 'A primeira série não pode ser drop-set.' : t.desc}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {showRpe && (
        <section className="stack-8" aria-label="Esforço da série (RPE)">
          <h3 className="label-up">Esforço (RPE)</h3>
          <p className="muted small">Quanto a série foi pesada. Ajuda a saber quando subir a carga.</p>
          <div className="rpe-grid">
            {RPE_OPTIONS.map((v) => (
              <button key={v} type="button" className={`rpe-chip${s.rpe === v ? ' on' : ''}`} aria-pressed={s.rpe === v} onClick={() => onRpe(s.rpe === v ? null : v)}>
                {String(v).replace('.', ',')}
              </button>
            ))}
          </div>
          <p className="small rpe-help" aria-live="polite">{s.rpe ? `RPE ${String(s.rpe).replace('.', ',')}: ${RPE_HELP[s.rpe]}.` : 'Sem RPE nesta série.'}</p>
        </section>
      )}

      {onRemove && (
        <button type="button" className="btn btn-outline danger-outline" disabled={sets.length === 1} onClick={() => { onRemove(); onClose(); }}>
          Remover esta série
        </button>
      )}
    </Sheet>
  );
}

function Row({ icon, label, desc, onClick, to, danger, disabled }) {
  const inner = (
    <>
      <span className="menu-icon" aria-hidden="true">{icon}</span>
      <span className="grow-min stack-0">
        <span className="strong">{label}</span>
        {desc && <span className="muted small">{desc}</span>}
      </span>
    </>
  );
  return (
    <li>
      {to ? (
        <Link to={to} className="menu-row">{inner}</Link>
      ) : (
        <button type="button" className={`menu-row${danger ? ' danger' : ''}`} onClick={onClick} disabled={disabled}>{inner}</button>
      )}
    </li>
  );
}

const I = {
  chart: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6" /></svg>,
  swap: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" /></svg>,
  up: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>,
  down: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12l7 7 7-7" /></svg>,
  trash: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>,
  clock: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9 2h6" /></svg>,
  ruler: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17L17 3l4 4L7 21z" /><path d="M7 13l2 2M10 10l2 2M13 7l2 2" /></svg>,
  note: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16v12l-4 4H4z" /><path d="M16 20v-4h4M8 9h8M8 13h5" /></svg>,
};

// Menu de um exercício (no treino e no editor). Cada ação só aparece se for passada.
export function ExerciseMenu({ exercise, kind, index, count, onClose, onSwap, onMove, onRemove, removeLabel, onRest, onKind, onNote }) {
  const name = exercise.name?.trim();
  return (
    <Sheet title={name || 'Exercício'} onClose={onClose}>
      <ul className="list tight">
        {name && <Row icon={I.chart} label="Histórico e recordes" desc="Gráficos, melhores marcas e todas as vezes que você fez" to={`/app/exercicio/${encodeURIComponent(name)}`} />}
        {onNote && <Row icon={I.note} label={exercise.note ? 'Editar anotação' : 'Adicionar anotação'} desc="Ex.: banco na posição 4, pegada fechada" onClick={() => { onNote(); onClose(); }} />}
        {onSwap && <Row icon={I.swap} label="Trocar exercício" desc="Aparelho ocupado? Escolha outro no lugar" onClick={() => { onSwap(); onClose(); }} />}
        {onMove && <Row icon={I.up} label="Mover para cima" disabled={index === 0} onClick={() => { onMove(-1); onClose(); }} />}
        {onMove && <Row icon={I.down} label="Mover para baixo" disabled={index === count - 1} onClick={() => { onMove(1); onClose(); }} />}
      </ul>

      {onRest && (
        <label className="menu-field">
          <span className="menu-icon" aria-hidden="true">{I.clock}</span>
          <span className="grow-min strong">Descanso</span>
          <select className="select compact" value={exercise.rest ?? 90} onChange={(e) => onRest(Number(e.target.value))}>
            {REST_OPTIONS.map((r) => <option key={r} value={r}>{r ? formatDuration(r) : 'Sem descanso'}</option>)}
          </select>
        </label>
      )}

      {onKind && (
        <label className="menu-field">
          <span className="menu-icon" aria-hidden="true">{I.ruler}</span>
          <span className="grow-min strong">Medir por</span>
          <select className="select compact" value={kind} onChange={(e) => onKind(e.target.value)}>
            {Object.entries(KINDS).map(([id, k]) => <option key={id} value={id}>{k.label}</option>)}
          </select>
        </label>
      )}

      {onRemove && (
        <ul className="list tight">
          <Row icon={I.trash} label={removeLabel || 'Remover exercício'} danger onClick={() => { onRemove(); onClose(); }} />
        </ul>
      )}
    </Sheet>
  );
}

// Botão de três pontinhos.
export function MoreButton({ label, onClick }) {
  return (
    <button type="button" className="icon-btn small" aria-label={label} onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
    </button>
  );
}
