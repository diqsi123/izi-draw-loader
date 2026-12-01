const scene = document.querySelector('.scene');
const orbits = scene.querySelector('.provider-orbits');
const providers = [...orbits.querySelectorAll('.provider')];
const mark = scene.querySelector('#preview');
const caption = scene.querySelector('.caption');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const periods = [...orbits.querySelectorAll('.revolution,.upright')];
let animations = [];
const flights = [];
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
  for (const { provider, parent, layer } of flights) {
    parent.append(provider);
    layer.remove();
  }
  flights.length = 0;
  busy = false;
}
function animate(el, frames, duration, easing = 'linear') {
  const animation = el.animate(frames, { duration, easing, fill: 'forwards' });
  animations.push(animation);
  return animation;
}
function approachFrames(dx, dy, angularStep, curve) {
  return Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    const progress = t*t*t*(10 + t*(6*t - 15));
    // Release along the orbit tangent and arrive with zero velocity.
    const bend = angularStep*t*(1-t)**2 + curve*5*t*t*(1-t)**2;
    const x = dx*progress + dy*bend;
    const y = dy*progress - dx*bend;
    const scale = 1 - .83 * Math.max(0, (progress-.26)/.74)**2;
    return { offset:t, transform:`translate(${x}px,${y}px) scale(${scale})`, opacity:Math.min(1,(1-progress)/.07) };
  });
}
export async function finishFlight(settings, onArrival, paused = false) {
  if (busy) return;
  busy = true;
  const run = ++version;
  const duration = reduced.matches ? 80 : settings.travel;
  if (!reduced.matches) {
    const target = mark.getBoundingClientRect();
    const bounds = scene.getBoundingClientRect();
    const departures = providers.map(provider => {
      const ring = getComputedStyle(provider.closest('.provider-ring'));
      const direction = Math.sign(parseFloat(ring.getPropertyValue('--turn')));
      const period = parseFloat(ring.getPropertyValue('--period')) * settings.period / 65;
      return { provider, origin: provider.getBoundingClientRect(), direction, period };
    });

    for (const { provider, origin, direction, period } of departures) {
      const dx = target.left + target.width / 2 - origin.left - origin.width / 2;
      const dy = target.top + target.height / 2 - origin.top - origin.height / 2;
      const angularStep = paused ? 0 : direction * 2 * Math.PI * duration / (period * 1000);
      const layer = document.createElement('div');
      layer.className = 'provider-flight';
      layer.setAttribute('aria-hidden', 'true');
      Object.assign(layer.style, {
        left: origin.left - bounds.left + 'px', top: origin.top - bounds.top + 'px',
        width: origin.width + 'px', height: origin.height + 'px',
      });
      flights.push({ provider, parent: provider.parentElement, layer });
      layer.append(provider);
      scene.append(layer);
      animate(layer, approachFrames(dx, dy, angularStep, direction * settings.curve / 100), duration);
    }
    animate(mark, [{transform:'scale(1)',offset:0},{transform:'scale(1)',offset:.62},
      {transform:'scale(1.055)',offset:.84},{transform:'scale(1)',offset:1}], duration);
  }
  animate(orbits, [{opacity:1},{opacity:0}], duration*.60, 'ease-out');
  animate(caption, [{opacity:1},{opacity:0}], duration*.45, 'ease-out');
  await Promise.all(animations.map(a => a.finished.catch(() => {})));
  if (run === version) onArrival();
}
