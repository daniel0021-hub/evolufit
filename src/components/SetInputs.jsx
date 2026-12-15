import { parseTime } from '../sets.js';

const toStr = (v) => (v === undefined || v === null ? '' : String(v));

// Campos de uma série, conforme o tipo do exercício. prev = série da última vez (vira dica no campo).
export default function SetInputs({ kind, set, prev, onChange, label }) {
  if (kind === 'time') {
    const secs = parseTime(set.secs);
    const has = toStr(set.secs) !== '';
    const pSecs = parseTime(prev?.secs);
    const update = (min, sec) => {
      const m = min === '' ? 0 : Number(min);
      const s = sec === '' ? 0 : Number(sec);
      onChange({ secs: min === '' && sec === '' ? '' : m * 60 + s });
    };
    const minV = has ? String(Math.floor(secs / 60)) : '';
    const secV = has ? String(secs % 60) : '';
    return (
      <>
        <input className="num-input" inputMode="numeric" placeholder={pSecs ? String(Math.floor(pSecs / 60)) : '0'} aria-label={`${label}: minutos`}
          value={minV} onChange={(e) => update(e.target.value.replace(/\D/g, '').slice(0, 3), secV)} />
        <input className="num-input" inputMode="numeric" placeholder={pSecs ? String(pSecs % 60) : '0'} aria-label={`${label}: segundos`}
          value={secV} onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, '').slice(0, 2);
            update(minV, raw === '' ? '' : String(Math.min(59, Number(raw))));
          }} />
      </>
    );
  }
  if (kind === 'cardio') {
    return (
      <>
        <input className="num-input" inputMode="decimal" placeholder={toStr(prev?.min) || '0'} aria-label={`${label}: minutos`}
          value={toStr(set.min)} onChange={(e) => onChange({ min: e.target.value.replace(/[^\d.,]/g, '') })} />
        <input className="num-input" inputMode="decimal" placeholder={toStr(prev?.km) || '0'} aria-label={`${label}: distância em km`}
          value={toStr(set.km)} onChange={(e) => onChange({ km: e.target.value.replace(/[^\d.,]/g, '') })} />
      </>
    );
  }
  return (
    <>
      <input className="num-input" inputMode="decimal" placeholder={toStr(prev?.kg) || '0'} aria-label={`${label}: carga em kg`}
        value={toStr(set.kg)} onChange={(e) => onChange({ kg: e.target.value.replace(/[^\d.,]/g, '') })} />
      <input className="num-input" inputMode="numeric" placeholder={toStr(prev?.reps) || '0'} aria-label={`${label}: repetições`}
        value={toStr(set.reps)} onChange={(e) => onChange({ reps: e.target.value.replace(/\D/g, '') })} />
    </>
  );
}
