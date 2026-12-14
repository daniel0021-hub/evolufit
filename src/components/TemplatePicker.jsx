import Sheet from './Sheet.jsx';
import { TEMPLATES } from '../library.js';
import { Sparkle } from './AIBuilder.jsx';

export default function TemplatePicker({ onBlank, onTemplate, onAI, onClose, busy }) {
  return (
    <Sheet title="Novo treino" onClose={onClose}>
      <button type="button" className="pick-row card-like ai-row" onClick={onAI} disabled={busy}>
        <span className="muscle-badge ai-badge" aria-hidden="true"><Sparkle size={20} /></span>
        <span className="grow-min stack-0">
          <span className="strong">Montar com IA</span>
          <span className="muted small">Responda 6 perguntas e receba um plano completo</span>
        </span>
      </button>

      <button type="button" className="pick-row card-like" onClick={onBlank} disabled={busy}>
        <span className="muscle-badge" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </span>
        <span className="grow-min stack-0">
          <span className="strong">Treino em branco</span>
          <span className="muted small">Monte do seu jeito, exercício por exercício</span>
        </span>
      </button>

      <h3 className="label-up">Modelos prontos</h3>
      <ul className="list">
        {TEMPLATES.map((t) => (
          <li key={t.id}>
            <button type="button" className="template-card" onClick={() => onTemplate(t)} disabled={busy}>
              <span className="row-between">
                <span className="strong">{t.name}</span>
                <span className="tag">{t.level}</span>
              </span>
              <span className="muted small">{t.desc}</span>
              <span className="muted small">
                {t.workouts.length} {t.workouts.length === 1 ? 'treino' : 'treinos'} · {t.days}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="muted small">Os modelos são um ponto de partida. Depois você ajusta exercícios, séries e cargas como quiser.</p>
    </Sheet>
  );
}
