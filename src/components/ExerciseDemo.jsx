import { useEffect, useState } from 'react';
import Sheet from './Sheet.jsx';
import { guideFor } from '../exerciseGuide.js';
import { findInLibrary } from '../library.js';

// "Como fazer": fotos do começo e do fim do movimento alternando, passos e erro comum.
export default function ExerciseDemo({ name, onClose }) {
  return (
    <Sheet title={name} onClose={onClose}>
      <GuideBody name={name} />
    </Sheet>
  );
}

export function GuideBody({ name }) {
  const guide = guideFor(name);
  const info = findInLibrary(name);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const hasGuide = Boolean(guide);

  useEffect(() => {
    if (!playing || !hasGuide) return undefined;
    const t = setInterval(() => setFrame((f) => 1 - f), 1100);
    return () => clearInterval(t);
  }, [playing, hasGuide]);

  return (
    <>
      {guide ? (
        <>
          <button
            type="button"
            className="demo-stage"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pausar demonstração' : 'Continuar demonstração'}
          >
            {guide.images.map((src, i) => (
              <img key={src} src={src} alt={i === 0 ? `${name}: começo do movimento` : `${name}: fim do movimento`} className={frame === i ? 'on' : ''} width="600" height="400" />
            ))}
            <span className="demo-badge">{frame === 0 ? 'Começo' : 'Fim'}</span>
            {!playing && <span className="demo-paused">Pausado · toque para continuar</span>}
          </button>

          {info && (
            <div className="demo-tags">
              <span className="tag">{info.muscle}</span>
              <span className="tag">{info.equipment}</span>
            </div>
          )}

          <section className="stack-8">
            <h3 className="label-up">Como fazer</h3>
            <ol className="demo-steps">
              {guide.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </section>

          <section className="demo-mistake">
            <span className="strong small">Erro comum</span>
            <span className="small">{guide.mistake}</span>
          </section>

          <a className="btn btn-outline" href={guide.video} target="_blank" rel="noopener noreferrer">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4" /><path d="M10 9l5 3-5 3z" fill="currentColor" /></svg>
            Ver vídeos no YouTube
          </a>
          <p className="muted small center-text">Na dúvida, peça para um professor da academia conferir sua postura.</p>
        </>
      ) : (
        <p className="muted">Este exercício foi criado por você, então ainda não tem demonstração. <a className="link-accent" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} execução correta`)}`} target="_blank" rel="noopener noreferrer">Procurar vídeos no YouTube</a></p>
      )}
    </>
  );
}

// Botão pequeno de "Como fazer", usado nos cartões de exercício.
export function HowToButton({ name, onOpen, compact = false }) {
  if (!name?.trim()) return null;
  return (
    <button type="button" className={`howto-btn ${compact ? 'compact' : ''}`} onClick={() => onOpen(name)} aria-label={`Como fazer ${name}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M10 8.5l5 3.5-5 3.5z" fill="currentColor" /></svg>
      {!compact && 'Como fazer'}
    </button>
  );
}
