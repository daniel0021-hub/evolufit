// Ícones das conquistas, desenhados em SVG (sem emoji).
const PATHS = {
  treinos: <><path d="M6.5 8v8M17.5 8v8M4 10v4M20 10v4M6.5 12h11" /></>,
  sequencia: <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.2-4.8.3 1.6 1.1 2.6 2.3 3.1C11 8.6 11.3 5.6 12 3z" />,
  forca: <><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></>,
  extra: <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" />,
};

export default function Medal({ group, done, size = 52 }) {
  return (
    <span className={`medal${done ? ' on' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size * 0.46} height={size * 0.46} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {PATHS[group] ?? PATHS.extra}
      </svg>
    </span>
  );
}

export function Flame({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS.sequencia}
    </svg>
  );
}
