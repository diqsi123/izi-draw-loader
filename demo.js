import { createDrawSVG, normalize, defaults, ranges } from './loader.js';

const get = id => document.getElementById(id);
const names = {
  duration: ['Длительность цикла', 'с'], size: ['Размер', 'px'],
  stroke: ['Толщина контура', 'ед.'], fill: ['Интенсивность заливки', '%'],
};
const format = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });
const fromURL = () => normalize(Object.fromEntries(new URL(location.href).searchParams));
let settings = fromURL();
let paused = false;
const preview = get('preview').attachShadow({ mode: 'open' });
preview.innerHTML = createDrawSVG(settings);
const svg = preview.querySelector('svg');
const line = preview.querySelector('.line');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const animations = () => [...preview.querySelectorAll('.line,.ink')].flatMap(el => el.getAnimations());

for (const [key, { min, max, step }] of Object.entries(ranges)) {
  const label = document.createElement('label');
  label.className = 'field';
  label.innerHTML = `<span class="field-head"><span>${names[key][0]}</span><output id="${key}-value" for="${key}"></output></span>
    <input id="${key}" type="range" min="${min}" max="${max}" step="${step}">`;
  get('sliders').append(label);
}
function syncURL() {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(settings)) {
    if (value === defaults[key]) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  history.replaceState(null, '', url);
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
  for (const key of Object.keys(ranges)) {
    get(key).value = next[key];
    get(key + '-value').textContent = format.format(next[key]) + ' ' + names[key][1];
  }
  get('color').value = next.color;
  get('hex').textContent = next.color.toUpperCase();
  get('status').textContent = '';
}
document.querySelector('.settings').addEventListener('input', ({ target }) => {
  if (!Object.hasOwn(defaults, target.id)) return;
  update(normalize({ ...settings, [target.id]: target.value }));
  syncURL();
});
function playback() {
  document.querySelector('.playback').hidden = reduced.matches;
  for (const el of preview.querySelectorAll('.line,.ink')) el.style.animationPlayState = paused ? 'paused' : 'running';
  get('pause').textContent = paused ? 'Продолжить' : 'Пауза';
}
get('pause').onclick = () => { paused = !paused; playback(); };
get('replay').onclick = () => {
  for (const animation of animations()) animation.currentTime = 0;
  paused = false;
  playback();
};
get('reset').onclick = () => { update(defaults); syncURL(); get('replay').click(); };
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
window.addEventListener('popstate', () => update(fromURL()));
reduced.addEventListener('change', playback);
update(settings);
playback();
