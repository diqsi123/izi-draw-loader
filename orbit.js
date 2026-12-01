const scene = document.querySelector('.scene');
const orbits = scene.querySelector('.provider-orbits');
const provider = scene.querySelector('.provider-lolzteam');
const mark = scene.querySelector('#preview');
const caption = scene.querySelector('.caption');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const periods = [...orbits.querySelectorAll('.revolution,.upright')];
let animations = [];
let sprite;
let version = 0;
let busy = false;

export const flightRanges = {
  travel: { min: 200, max: 1400, step: 10, initial: 440 },
  curve: { min: -100, max: 100, step: 5, initial: 45 },
  period: { min: 8, max: 100, step: 1, initial: 65 },
};
export function readFlight(input) {
  return Object.fromEntries(Object.entries(flightRanges).map(([key, { min, max, step, initial }]) => {
    const raw = input[key];
    const value = raw == null || String(raw).trim() === '' || !Number.isFinite(+raw) ? initial : +raw;
    return [key, min + step * Math.round((Math.max(min, Math.min(max, value)) - min) / step)];
  }));
}
export function spin(period, paused) {
  for (const el of periods) {
    el.style.animationPlayState = paused ? 'paused' : 'running';
    for (const animation of el.getAnimations()) animation.updatePlaybackRate(65 / period);
  }
}
export function resetFlight() {
  version++;
  for (const animation of animations) animation.cancel();
  animations = [];
  sprite?.remove();
  sprite = undefined;
  provider.style.visibility = '';
  busy = false;
}
function animate(el, frames, duration, easing = 'linear') {
  const animation = el.animate(frames, { duration, easing, fill: 'forwards' });
  animations.push(animation);
  return animation;
}
export async function finishFlight(settings, onArrival, paused = false) {
  if (busy) return;
  busy = true;
  const run = ++version;
  const duration = reduced.matches ? 80 : settings.travel;
  if (!reduced.matches) {
    const origin = provider.getBoundingClientRect();
    const target = mark.getBoundingClientRect();
    const bounds = scene.getBoundingClientRect();
    const dx = target.left + target.width / 2 - origin.left - origin.width / 2;
    const dy = target.top + target.height / 2 - origin.top - origin.height / 2;
    const angularStep = paused ? 0 : 2 * Math.PI * duration / (settings.period * 1000);
    sprite = provider.cloneNode(true);
    sprite.classList.add('provider-flight');
    sprite.setAttribute('aria-hidden', 'true');
    Object.assign(sprite.style, {left: origin.left - bounds.left + 'px', top: origin.top - bounds.top + 'px',
      width: origin.width + 'px', height: origin.height + 'px'});
    scene.append(sprite);
    provider.style.visibility = 'hidden';
    const frames = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40, ease = t*t*t*(10 + t*(6*t - 15));
      // Keep the orbital tangent at release, then settle precisely on Z.
      const bend = angularStep*t*(1-t)**2 + (settings.curve/100)*5*t*t*(1-t)**2;
      const x = dx*ease + dy*bend, y = dy*ease - dx*bend;
      const scale = 1 - .83 * (Math.max(0, (ease-.26)/.74))**2;
      return { offset:t, transform:`translate(${x}px,${y}px) scale(${scale})`, opacity:Math.min(1,(1-ease)/.07) };
    });
    animate(sprite, frames, duration);
    animate(mark, [{transform:'scale(1)',offset:0},{transform:'scale(1)',offset:.62},
      {transform:'scale(1.055)',offset:.84},{transform:'scale(1)',offset:1}], duration);
  }
  animate(orbits, [{opacity:1},{opacity:0}], duration*.60, 'ease-out');
  animate(caption, [{opacity:1},{opacity:0}], duration*.45, 'ease-out');
  await Promise.all(animations.map(a => a.finished.catch(() => {})));
  if (run === version) onArrival();
}
