import { useEffect, useRef, useState } from 'react';

const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const fullFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const num = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

function niceTicks(min, max, count = 4) {
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.1);
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

/**
 * Gráfico de linha de uma série: points = [{ t: Date, v: number, label?: string }].
 * Linha 2px, marcadores 8px, grade discreta, mira + dica ao tocar/passar o dedo.
 */
export default function LineChart({ points, unit = 'kg', height = 220, ariaLabel }) {
  const box = useRef(null);
  const [width, setWidth] = useState(340);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = { top: 16, right: 16, bottom: 28, left: 44 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;

  const values = points.map((p) => p.v);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const yMin = ticks[0];
  const yMax = ticks.at(-1);
  const times = points.map((p) => p.t.getTime());
  const tMin = Math.min(...times);
  const tMax = Math.max(...times);
  const x = (t) => (tMax === tMin ? w / 2 : ((t - tMin) / (tMax - tMin)) * w);
  const y = (v) => h - ((v - yMin) / (yMax - yMin || 1)) * h;

  const xy = points.map((p) => ({ ...p, px: x(p.t.getTime()), py: y(p.v) }));
  const path = xy.map((p, i) => `${i ? 'L' : 'M'}${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(' ');
  const best = xy.reduce((a, p) => (p.v > a.v ? p : a), xy[0]);
  const last = xy.at(-1);

  // Rótulos do eixo X: primeiro, último e um do meio se couber.
  const xLabels = [xy[0]];
  if (xy.length > 2 && w > 260) xLabels.push(xy[Math.floor(xy.length / 2)]);
  if (xy.length > 1) xLabels.push(last);

  function onMove(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - r.left - pad.left;
    let nearest = xy[0];
    for (const p of xy) if (Math.abs(p.px - mx) < Math.abs(nearest.px - mx)) nearest = p;
    setHover(nearest);
  }

  const tipLeft = hover ? Math.min(Math.max(hover.px + pad.left, 70), width - 70) : 0;

  return (
    <div className="chart" ref={box}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={ariaLabel}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
      >
        <g transform={`translate(${pad.left},${pad.top})`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={0} x2={w} y1={y(t)} y2={y(t)} className="grid" />
              <text x={-10} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">{num(t)}</text>
            </g>
          ))}
          {xLabels.map((p, i) => (
            <text
              key={i}
              x={p.px}
              y={h + 20}
              className="axis"
              textAnchor={xy.length === 1 ? 'middle' : i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}
            >
              {dayFmt.format(p.t)}
            </text>
          ))}

          {hover && <line x1={hover.px} x2={hover.px} y1={0} y2={h} className="crosshair" />}

          <path d={path} className="line" />
          {xy.map((p, i) => (
            <circle key={i} cx={p.px} cy={p.py} r={p === hover ? 6 : 4} className={`dot${p === best ? ' best' : ''}`} />
          ))}

          {/* Rótulo direto só no último ponto */}
          {!hover && (
            <text x={last.px} y={last.py - 12} className="value-label" textAnchor={last.px > w - 30 ? 'end' : 'middle'}>
              {num(last.v)} {unit}
            </text>
          )}
        </g>
      </svg>
      {hover && (
        <div className="chart-tip" style={{ left: tipLeft }} role="status">
          <strong>{num(hover.v)} {unit}</strong>
          <span>{fullFmt.format(hover.t)}</span>
          {hover.label && <span>{hover.label}</span>}
        </div>
      )}
    </div>
  );
}
