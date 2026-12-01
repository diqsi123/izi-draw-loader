import { outline } from './shape.js';

export const ranges = {
  duration: { min: 0.5, max: 6, step: 0.05, initial: 2.65 },
  size: { min: 24, max: 160, step: 2, initial: 40 },
  stroke: { min: 0.4, max: 3, step: 0.1, initial: 1.7 },
  fill: { min: 0, max: 100, step: 1, initial: 100 },
};
export const defaults = {
  ...Object.fromEntries(Object.entries(ranges).map(([key, range]) => [key, range.initial])),
  color: '#7af9a3',
};

export function normalize(input = {}) {
  const settings = { ...defaults };
  for (const [key, { min, max, step }] of Object.entries(ranges)) {
    const raw = input[key];
    if (raw == null || String(raw).trim() === '' || !Number.isFinite(Number(raw))) continue;
    const clamped = Math.max(min, Math.min(max, Number(raw)));
    settings[key] = Number((min + Math.round((clamped - min) / step) * step).toFixed(2));
  }
  if (/^#[a-f0-9]{6}$/i.test(input.color)) settings.color = input.color.toLowerCase();
  return settings;
}

// Self-contained SVG, suitable for an <img> or a downloadable file.
export function createDrawSVG(input) {
  const { duration, size, stroke, fill, color } = normalize(input);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 31 31" width="${size}" height="${size}" role="img" aria-label="IZI Draw">
  <defs>
    <path id="track" d="${outline}" pathLength="100"/>
    <linearGradient id="ink" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="27.46">
      <stop stop-color="#6ae4b8"/><stop offset=".19" stop-color="#7af9a3"/><stop offset=".45" stop-color="#5cc685"/><stop offset=".72" stop-color="#41925c"/><stop offset="1" stop-color="#285f42"/>
    </linearGradient>
  </defs>
  <style>
    .line { animation: draw ${duration}s cubic-bezier(.37,0,.27,1) infinite }
    .ink { animation: paint ${duration}s ease-in-out infinite }
    @keyframes draw {
      0%,7% { stroke-dashoffset:100; opacity:0 } 12% { opacity:1 }
      55%,68% { stroke-dashoffset:0; opacity:1 } 94%,100% { stroke-dashoffset:-100; opacity:0 }
    }
    @keyframes paint { 0%,43%,94%,100% {opacity:0} 60%,68% {opacity:1} }
    @media(prefers-reduced-motion:reduce) { .line,.ink {animation:none} }
  </style>
  <use href="#track" fill="#1f4533" stroke="#479e66" stroke-width="1.1" stroke-linejoin="round"/>
  <g opacity="${fill / 100}"><use class="ink" href="#track" fill="url(#ink)"/></g>
  <use class="line" href="#track" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="100 100"/>
</svg>`;
}
