import { LEVELS, levelOf, labelOf } from '../muscles.js';

const BODY = '#1C1F23';
const fmt = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-BR');

// Formas de cada músculo (frente e costas). Coordenadas num quadro de 100 × 220.
const FRONT = [
  ['Ombros', <ellipse key="o1" cx="26" cy="39" rx="8" ry="7" />, <ellipse key="o2" cx="74" cy="39" rx="8" ry="7" />],
  ['Peito', <path key="p1" d="M32 37 Q41 32 49 35 L49 54 Q40 58 32 52 Z" />, <path key="p2" d="M68 37 Q59 32 51 35 L51 54 Q60 58 68 52 Z" />],
  ['Bíceps', <ellipse key="b1" cx="21.5" cy="57" rx="5" ry="11" />, <ellipse key="b2" cx="78.5" cy="57" rx="5" ry="11" />],
  ['Abdômen', <rect key="a" x="41" y="58" width="18" height="40" rx="5" />],
  ['Quadríceps', <path key="q1" d="M33 121 Q40 116 49 120 L47 164 Q41 169 36 164 Z" />, <path key="q2" d="M67 121 Q60 116 51 120 L53 164 Q59 169 64 164 Z" />],
  ['Panturrilha', <ellipse key="c1" cx="41" cy="190" rx="4.5" ry="14" />, <ellipse key="c2" cx="59" cy="190" rx="4.5" ry="14" />],
];
const BACK = [
  ['Costas', <path key="t" d="M38 30 Q50 26 62 30 L58 42 L42 42 Z" />, <path key="l1" d="M32 41 L49 43 L49 84 Q40 82 34 70 Z" />, <path key="l2" d="M68 41 L51 43 L51 84 Q60 82 66 70 Z" />, <rect key="lo" x="42" y="86" width="16" height="15" rx="3" />],
  ['Ombros', <ellipse key="o1" cx="26" cy="39" rx="8" ry="7" />, <ellipse key="o2" cx="74" cy="39" rx="8" ry="7" />],
  ['Tríceps', <ellipse key="t1" cx="21.5" cy="57" rx="5" ry="11" />, <ellipse key="t2" cx="78.5" cy="57" rx="5" ry="11" />],
  ['Glúteos', <ellipse key="g1" cx="42" cy="114" rx="8.5" ry="9" />, <ellipse key="g2" cx="58" cy="114" rx="8.5" ry="9" />],
  ['Posterior', <path key="h1" d="M33 126 Q40 122 49 125 L47 166 Q41 170 36 166 Z" />, <path key="h2" d="M67 126 Q60 122 51 125 L53 166 Q59 170 64 166 Z" />],
  ['Panturrilha', <ellipse key="c1" cx="41" cy="187" rx="6" ry="14" />, <ellipse key="c2" cx="59" cy="187" rx="6" ry="14" />],
];

// Silhueta neutra por baixo dos músculos.
function Silhouette() {
  return (
    <g fill={BODY} pointerEvents="none">
      <circle cx="50" cy="13" r="10" />
      <rect x="45" y="21" width="10" height="9" rx="3" />
      <path d="M29 32 Q50 27 71 32 L74 70 Q72 98 67 108 L33 108 Q28 98 26 70 Z" />
      <ellipse cx="21.5" cy="57" rx="6.5" ry="13" /><ellipse cx="78.5" cy="57" rx="6.5" ry="13" />
      <ellipse cx="19" cy="83" rx="5" ry="13" /><ellipse cx="81" cy="83" rx="5" ry="13" />
      <circle cx="18" cy="100" r="4" /><circle cx="82" cy="100" r="4" />
      <path d="M33 104 L67 104 L69 124 L31 124 Z" />
      <path d="M31 120 L49.5 120 L48 172 L35 172 Z" /><path d="M69 120 L50.5 120 L52 172 L65 172 Z" />
      <ellipse cx="41" cy="190" rx="6.5" ry="17" /><ellipse cx="59" cy="190" rx="6.5" ry="17" />
      <ellipse cx="40" cy="210" rx="6" ry="3.5" /><ellipse cx="60" cy="210" rx="6" ry="3.5" />
    </g>
  );
}

function Figure({ parts, perWeek, selected, onSelect, title }) {
  return (
    <figure className="mmap-fig">
      <svg viewBox="0 0 100 220" aria-hidden="true">
        <Silhouette />
        {parts.map(([g, ...shapes]) => {
          const on = selected === g;
          return (
            <g
              key={g}
              fill={LEVELS[levelOf(perWeek[g] || 0)].color}
              stroke={on ? '#F4F5F2' : '#0E0F11'}
              strokeWidth={on ? 1.6 : 0.8}
              className="mmap-part"
              onClick={() => onSelect?.(on ? null : g)}
            >
              <title>{`${labelOf(g)}: ${fmt(perWeek[g] || 0)} séries por semana`}</title>
              {shapes}
            </g>
          );
        })}
      </svg>
      <figcaption className="muted small">{title}</figcaption>
    </figure>
  );
}

/** Mapa do corpo colorido pelas séries por semana de cada grupo. perWeek = { Peito: 12, ... } */
export default function MuscleMap({ perWeek, selected, onSelect, compact = false }) {
  const worked = Object.entries(perWeek).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const summary = worked.length
    ? `Mapa dos músculos. Mais trabalhados: ${worked.slice(0, 3).map(([g, v]) => `${labelOf(g)} ${fmt(v)} séries por semana`).join(', ')}.`
    : 'Mapa dos músculos: nenhum músculo treinado no período.';
  return (
    <div className={`mmap${compact ? ' compact' : ''}`}>
      <div className="mmap-figs" role="img" aria-label={summary}>
        <Figure parts={FRONT} perWeek={perWeek} selected={selected} onSelect={onSelect} title="Frente" />
        <Figure parts={BACK} perWeek={perWeek} selected={selected} onSelect={onSelect} title="Costas" />
      </div>
      <ul className="mmap-legend" aria-label="Legenda: séries por semana">
        {LEVELS.map((l) => (
          <li key={l.label}><span className="mmap-swatch" style={{ background: l.color }} aria-hidden="true" />{l.label}</li>
        ))}
      </ul>
    </div>
  );
}
