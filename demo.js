import { createDrawSVG, normalize, defaults, ranges } from './loader.js';

import { flightRanges, readFlight, spin, finishFlight, resetFlight } from './orbit.js?v=e9cfdf7da6';

const get = id => document.getElementById(id);
const names = {
  duration: ['Длительность цикла', 'с'], size: ['Размер', 'px'],
  travel: ['Длительность влёта', 'мс'], curve: ['Изгиб траектории', '%'],
  period: ['Оборот внутреннего кольца', 'с'], stroke: ['Толщина контура', 'ед.'], fill: ['Интенсивность заливки', '%'],
};
const format = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });
const urlParams = () => Object.fromEntries(new URL(location.href).searchParams);
const fromURL = () => ({ ...normalize(urlParams()), ...readFlight(urlParams()) });
const allDefaults = { ...defaults, ...readFlight({}) };
const allRanges = { ...ranges, ...flightRanges };
const fullscreen = urlParams().demo === '1';
let mode = !fullscreen && urlParams().mode === 'draw' ? 'draw' : 'orbit';
let timer;
document.body.classList.toggle('fullscreen', fullscreen);
let settings = fromURL();
let paused = false;
const preview = get('preview').attachShadow({ mode: 'open' });
preview.innerHTML = createDrawSVG(settings);
const svg = preview.querySelector('svg');
const line = preview.querySelector('.line');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const animations = () => [...preview.querySelectorAll('.line,.ink')].flatMap(el => el.getAnimations());

for (const [key, { min, max, step }] of Object.entries(allRanges)) {
  const label = document.createElement('label');
  label.className = 'field';
  label.innerHTML = `<span class="field-head"><span>${names[key][0]}</span><output id="${key}-value" for="${key}"></output></span>
    <input id="${key}" type="range" min="${min}" max="${max}" step="${step}">`;
  get(key in flightRanges ? 'orbit-controls' : 'sliders').append(label);
}
function syncURL() {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(settings)) {
    if (value === allDefaults[key]) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  if (mode === 'draw') url.searchParams.set('mode', mode);
  else url.searchParams.delete('mode');
  history.replaceState(null, '', url);
  url.searchParams.set('demo', '1');
  url.searchParams.delete('mode');
  get('open-demo').href = url.href;
}
function update(next) {
  if (next.duration !== settings.duration) {
    for (const animation of animations()) {
      const time = animation.currentTime ?? 0;
      animation.effect.target.style.animationDuration = next.duration + 's';
      animation.currentTime = time * next.duration / settings.duration;
    }
    // Keep the new speed when the system animation preference changes.
    for (const part of preview.querySelectorAll('.line,.ink')) part.style.animationDuration = next.duration + 's';
  }
  settings = next;
  svg.setAttribute('width', next.size);
  svg.setAttribute('height', next.size);
  line.setAttribute('stroke', next.color);
  line.setAttribute('stroke-width', next.stroke);
  preview.querySelector('g').setAttribute('opacity', next.fill / 100);
  for (const key of Object.keys(allRanges)) {
    get(key).value = next[key];
    get(key + '-value').textContent = format.format(next[key]) + ' ' + names[key][1];
  }
  get('color').value = next.color;
  spin(next.period, paused);
  get('hex').textContent = next.color.toUpperCase();
  get('status').textContent = '';
}
document.querySelector('.settings').addEventListener('input', ({ target }) => {
  if (!Object.hasOwn(allDefaults, target.id)) return;
  const next = { ...settings, [target.id]: target.value };
  update({ ...normalize(next), ...readFlight(next) });
  syncURL();
});
function playback() {
  get('pause').hidden = get('replay').hidden = reduced.matches;
  spin(settings.period, paused);
  for (const el of preview.querySelectorAll('.line,.ink')) el.style.animationPlayState = paused ? 'paused' : 'running';
  get('pause').textContent = paused ? 'Продолжить' : 'Пауза';
}
get('pause').onclick = () => { paused = !paused; playback(); };
get('replay').onclick = () => {
  clearTimeout(timer);
  resetFlight();
  get('try-flight').disabled = false;
  for (const el of document.querySelectorAll('.revolution,.upright')) {
    for (const animation of el.getAnimations()) animation.currentTime = 0;
  }
  for (const animation of animations()) animation.currentTime = 0;
  paused = false;
  playback();
};
get('reset').onclick = () => { update(allDefaults); syncURL(); get('replay').click(); };
get('download').onclick = () => {
  const url = URL.createObjectURL(new Blob([createDrawSVG(settings)], { type: 'image/svg+xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'izi-draw.svg';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
get('share').onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    get('status').textContent = 'Ссылка скопирована';
  } catch { window.prompt('Скопируйте ссылку', location.href); }
};
function setMode(next) {
  mode = next;
  document.body.dataset.mode = mode;
  get('mode-orbit').setAttribute('aria-pressed', String(mode === 'orbit'));
  get('mode-draw').setAttribute('aria-pressed', String(mode === 'draw'));
  get('draw-controls').open = mode === 'draw';
  get('replay').click();
  syncURL();
}
function complete() {
  if (mode !== 'orbit') return;
  clearTimeout(timer);
  get('try-flight').disabled = true;
  finishFlight(settings, () => {
    if (fullscreen) { location.assign('https://izi.market/'); return; }
    timer = setTimeout(() => {
      resetFlight();
      get('try-flight').disabled = false;
    }, 180);
  }, paused);
}
function scheduleDemo() {
  if (fullscreen) timer = setTimeout(complete, 2400);
}
get('mode-orbit').onclick = () => setMode('orbit');
get('mode-draw').onclick = () => setMode('draw');
get('try-flight').onclick = complete;
window.addEventListener('izi:auth-success', complete);
window.addEventListener('pagehide', () => clearTimeout(timer));
window.addEventListener('pageshow', e => {
  if (e.persisted) { get('replay').click(); scheduleDemo(); }
});
window.addEventListener('popstate', () => {
  update(fromURL());
  setMode(!fullscreen && urlParams().mode === 'draw' ? 'draw' : 'orbit');
});
reduced.addEventListener('change', playback);
update(settings);
setMode(mode);
scheduleDemo();
