import React, { useEffect, useRef, useState } from 'react';

export const compact = value => value >= 1e6 ? `${(value / 1e6).toFixed(value >= 1e7 ? 0 : 1)}M` : value >= 1e3 ? `${Math.round(value / 1e3)}K` : String(Math.round(value));

const niceMax = value => {
  const pow = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  return ([1, 2, 2.5, 4, 5, 8, 10].map(step => step * pow).find(candidate => candidate >= value)) || value;
};

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

const smooth = points => points.reduce((path, [x, y], index) => {
  if (!index) return `M${x},${y}`;
  const [px, py] = points[index - 1];
  const mid = (px + x) / 2;
  return `${path} C${mid},${py} ${mid},${y} ${x},${y}`;
}, '');

/** Responsive smooth area chart with an optional dashed comparison line and hover tooltip. */
export function AreaChart({ data, compare, height = 260, formatValue = String, color = '#ca8a04' }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const pad = { l: 46, r: 14, t: 12, b: 28 };
  const count = data.length;
  const max = niceMax(Math.max(...data.map(item => item.value), ...(compare || []).map(item => item.value), 1));
  const innerW = Math.max(0, width - pad.l - pad.r);
  const innerH = height - pad.t - pad.b;
  const x = index => pad.l + (count > 1 ? index * innerW / (count - 1) : innerW / 2);
  const y = value => pad.t + (1 - value / max) * innerH;
  const points = data.map((item, index) => [x(index), y(item.value)]);
  const comparePoints = compare?.map((item, index) => [x(index), y(item.value)]);
  const labelEvery = Math.ceil(count / Math.max(2, Math.floor(innerW / 70)));
  const ticks = [0, 1, 2, 3, 4].map(step => max * step / 4);
  const gradientId = useRef(`area-${Math.random().toString(36).slice(2)}`).current;

  const move = event => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.round((event.clientX - box.left - pad.l) / (innerW / Math.max(1, count - 1)));
    setHover(Math.max(0, Math.min(count - 1, index)));
  };

  return <div className="relative w-full" ref={ref} style={{ height }}>
    {width > 0 && <svg width={width} height={height} role="img" aria-label="Sales trend chart" onMouseMove={move} onMouseLeave={() => setHover(null)}>
      <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".28" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {ticks.map(tick => <g key={tick}>
        <line x1={pad.l} x2={width - pad.r} y1={y(tick)} y2={y(tick)} stroke="#ebe8e7" strokeDasharray={tick ? '3 4' : undefined} />
        <text x={pad.l - 8} y={y(tick) + 4} textAnchor="end" className="fill-[#8b8887] text-[10px] font-medium">{compact(tick)}</text>
      </g>)}
      {data.map((item, index) => index % labelEvery === 0 && <text key={item.label} x={x(index)} y={height - 8} textAnchor="middle" className="fill-[#8b8887] text-[10px] font-medium">{item.label}</text>)}
      {comparePoints && <path d={smooth(comparePoints)} fill="none" stroke="#b9b5b3" strokeWidth="1.5" strokeDasharray="4 4" />}
      <path d={`${smooth(points)} L${x(count - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#${gradientId})`} />
      <path d={smooth(points)} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
      {hover !== null && <g>
        <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} stroke="#111315" strokeOpacity=".15" />
        <circle cx={x(hover)} cy={y(data[hover].value)} r="5" fill="#fff" stroke={color} strokeWidth="2.5" />
      </g>}
    </svg>}
    {hover !== null && width > 0 && <div className="pointer-events-none absolute z-[5] flex -translate-x-1/2 flex-col gap-px whitespace-nowrap rounded-[9px] bg-ink px-2.5 py-[7px] text-white shadow-[0_8px_22px_rgba(0,0,0,.22)]" style={{ left: Math.min(Math.max(x(hover), 70), width - 70), top: Math.max(0, y(data[hover].value) - 58) }}>
      <small className="text-[10px] text-[#bdb9b7]">{data[hover].full || data[hover].label}</small>
      <b className="text-[12px] font-normal">{formatValue(data[hover].value)}</b>
      {compare && <small className="text-[10px] text-[#8f8b89]">Previous: {formatValue(compare[hover].value)}</small>}
    </div>}
  </div>;
}

/** Donut chart with a centre label. */
export function Donut({ segments, size = 168, thickness = 22, children, centerClass = '[&_b]:text-[21px]' }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return <div className="relative flex-none" style={{ width: size, height: size }}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Breakdown chart">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#f0eeed" strokeWidth={thickness} />
      {total > 0 && segments.map(segment => {
        const length = segment.value / total * circumference;
        const gap = segments.filter(item => item.value > 0).length > 1 ? 3 : 0;
        const node = <circle key={segment.label} cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={segment.color} strokeWidth={thickness} strokeDasharray={`${Math.max(0, length - gap)} ${circumference}`} strokeDashoffset={-offset} transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
        offset += length;
        return node;
      })}
    </svg>
    <div className={`absolute inset-0 flex flex-col items-center justify-center [&_b]:font-bold [&_b]:leading-[1.1] [&_small]:text-[10px] [&_small]:text-muted ${centerClass}`}>{children}</div>
  </div>;
}
