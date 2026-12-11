import { describeEvent, statusCard } from './battle-view.js';
import { sprite } from './ui.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const neutral = {transform: 'none'};
const translate = (x, y) => ({transform: `translate(${x}px, ${y}px)`});

async function animate(element, frames, duration, signal) {
  if (reducedMotion.matches || document.hidden || signal.aborted || !element.animate) return;
  const animation = element.animate(frames, {duration, easing: 'ease-out'});
  // A throttled refresh cycle can delay the finish event. Release the controls
  // on time even when the browser draws only a few frames.
  const deadline = setTimeout(() => animation.finish(), duration + 40);
  const cancel = () => animation.cancel();
  const finishIfReduced = () => { if (reducedMotion.matches) animation.finish(); };
  signal.addEventListener('abort', cancel, {once: true});
  reducedMotion.addEventListener('change', finishIfReduced);
  try {
    await animation.finished;
  } catch (error) {
    if (!signal.aborted) throw error;
  } finally {
    clearTimeout(deadline);
    signal.removeEventListener('abort', cancel);
    reducedMotion.removeEventListener('change', finishIfReduced);
  }
}

function updateFighter(field, side, event) {
  const {fighter} = event;
  const position = field.querySelector(`.fighter[data-side="${side}"]`);
  if (event.kind === 'switch') position.innerHTML = sprite(fighter.species, '', side === 'player');
  position.classList.toggle('ko', fighter.hp === 0);
  field.querySelector(`.hud[data-side="${side}"]`).outerHTML = statusCard(fighter, side);
  return position;
}

function drainBar(field, side, {fighter, lost}, signal) {
  const fill = field.querySelector(`.hud[data-side="${side}"] .hp-meter i`);
  return animate(fill, [
    {transform: `scaleX(${(fighter.hp + lost) / fighter.maxHp})`},
    {transform: `scaleX(${fighter.hp / fighter.maxHp})`}
  ], 210, signal);
}

function marker(parent, className, text = '') {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  element.setAttribute('aria-hidden', 'true');
  parent.append(element);
  return element;
}

async function playAttack(field, line, event, signal) {
  const actor = field.querySelector(`.fighter[data-side="${event.side}"]`);
  const target = field.querySelector(`.fighter[data-side="${event.target}"]`);
  const actorImage = actor.querySelector('img');
  const dx = (target.offsetLeft + target.offsetWidth / 2) - (actor.offsetLeft + actor.offsetWidth / 2);
  const dy = (target.offsetTop + target.offsetHeight / 2) - (actor.offsetTop + actor.offsetHeight / 2);
  const direction = Math.sign(dx);
  const ranged = event.move.category === 'special';
  const attackPose = ranged ? {transform: 'scale(1.09)'} : translate(dx * 0.66, dy * 0.66);
  const tint = event.move.fallback ? '' : `type-${event.move.type}`;

  line.textContent = `${event.attacker.fr} utilise ${event.move.name}.`;
  const approach = animate(actorImage, [neutral, translate(-direction * 8, 3), attackPose], 220, signal);
  if (ranged) {
    const bolt = marker(actor, `move-bolt ${tint}`);
    await Promise.all([approach, animate(bolt, [
      {transform: 'scale(.35)', opacity: 0},
      {transform: 'scale(1)', opacity: 1, offset: .28},
      {...translate(dx, dy), opacity: 1}
    ], 220, signal)]);
    bolt.remove();
  } else {
    await approach;
  }
  if (signal.aborted) return;

  // This is the impact frame. HP, text and the defender all use this one event.
  updateFighter(field, event.target, event);
  line.dataset.outcome = event.outcome;
  line.textContent = describeEvent(event);
  const {outcome} = event;
  const labels = {hit: `−${event.lost} PV`, miss: 'Raté !', immune: 'Immunité'};
  const badge = marker(target, `impact-label ${outcome}`, labels[outcome]);
  const effect = marker(target, `impact-effect ${outcome} ${tint}`);
  const reaction = {
    hit: [neutral, translate(direction * 13, -4), translate(-direction * 4, 1), neutral],
    miss: [neutral, translate(direction * 22, -9), translate(direction * 22, -9), neutral],
    immune: [neutral, {transform: 'scale(.96, 1.03)'}, neutral]
  };
  const animations = [
    animate(actorImage, [attackPose, neutral], 150, signal),
    animate(target.querySelector('img'), reaction[outcome], 300, signal),
    animate(effect, [{opacity: .3, scale: '.65'}, {opacity: 1, scale: '1'}, {opacity: 0, scale: '1.2'}], 300, signal)
  ];
  if (event.lost) animations.push(drainBar(field, event.target, event, signal));
  await Promise.all(animations);
  badge.remove();
  effect.remove();
}

export async function playBattleEvents(root, events, signal) {
  const field = root.querySelector('.field');
  const lines = root.querySelector('.battle-lines');
  const commands = root.querySelector('.commands');
  commands.setAttribute('aria-busy', 'true');
  commands.querySelectorAll('button').forEach(button => { button.disabled = true; });
  lines.replaceChildren();
  for (const event of events) {
    if (signal.aborted) return;
    const line = document.createElement('p');
    lines.append(line);
    if (event.kind === 'attack') {
      await playAttack(field, line, event, signal);
    } else {
      const position = updateFighter(field, event.side, event);
      line.textContent = describeEvent(event);
      if (event.kind === 'switch') {
        await animate(position.querySelector('img'), [{opacity: .25, transform: 'scale(.65)'}, {opacity: 1, transform: 'none'}], 180, signal);
      } else {
        await drainBar(field, event.side, event, signal);
      }
    }
  }
}
