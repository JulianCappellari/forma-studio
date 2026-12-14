// Movimiento del portal. Si GSAP no carga o se pide movimiento reducido, todo queda visible y sin animar.
const engine = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? undefined : window.gsap);

function enter(targets, from, options) {
  const gsap = engine();
  if (!gsap || !targets.length) return;
  // Las transiciones CSS de transform pelearían con el tween; clearProps las restituye al terminar.
  for (const target of targets) target.style.transition = 'none';
  gsap.from(targets, { opacity: 0, duration: 0.4, ease: 'power3.out', clearProps: 'all', ...from, ...options });
}

const all = (root, selector) => [...root.querySelectorAll(selector)];

// Apertura: se ejecuta una sola vez, al cargar el portal.
export function intro(root) {
  enter(all(root, '.team-heading > *'), { y: 18 }, { stagger: 0.07, duration: 0.6 });
  enter(all(root, '.team-panel'), { opacity: 1, clipPath: 'inset(100% 0% 0% 0%)' }, { stagger: 0.09, duration: 0.9, ease: 'expo.inOut' });
}

export function stepIn(root, keepSummary = false) {
  const extra = keepSummary ? '' : ', .booking-summary';
  enter(all(root, `.step-heading, .booking-step > :not(.step-heading), .team-gallery, .team-foot, .booking-ticket${extra}`),
    { y: 10 }, { stagger: 0.035, duration: 0.32 });
}

// En celular, la persona que entra se descubre de abajo hacia arriba.
export function swapPerson(panel) {
  if (!panel) return;
  enter([panel], { opacity: 1, clipPath: 'inset(100% 0% 0% 0%)' }, { duration: 0.5, ease: 'expo.out' });
  enter(all(panel, '.panel-name'), { y: 60 }, { duration: 0.55, delay: 0.08 });
}

let covering = false;

// Pantalla de color entre pasos: cubre, cambia el contenido por debajo y se retira. Dura menos de un segundo.
export function curtain(message, tone, swap) {
  if (covering) return Promise.resolve();
  const gsap = engine();
  if (!gsap) return Promise.resolve(swap());
  covering = true;
  const screen = document.createElement('div');
  screen.className = 'curtain';
  screen.dataset.person = tone;
  screen.setAttribute('aria-hidden', 'true');
  screen.textContent = message;
  document.body.append(screen);
  return new Promise(done => {
    const finish = () => { screen.remove(); covering = false; done(); };
    gsap.timeline({ onComplete: finish })
      .fromTo(screen, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.28, ease: 'power3.inOut' })
      .call(swap)
      .to(screen, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.3, ease: 'power3.inOut' }, '+=0.35');
  });
}

export function confirmed(root) {
  enter(all(root, '.success-icon'), { scale: 0.8 }, { duration: 0.45, ease: 'back.out(2)' });
  const gsap = engine();
  if (gsap && window.DrawSVGPlugin) {
    gsap.registerPlugin(window.DrawSVGPlugin);
    gsap.from(all(root, '.success-icon path'), { drawSVG: 0, duration: 0.55, delay: 0.25, ease: 'power2.inOut', clearProps: 'all' });
  }
  enter(all(root, '.booking-success .booking-ticket'), { y: 40, rotate: -1.5 }, { duration: 0.7, delay: 0.1, ease: 'expo.out' });
  enter(all(root, '.ticket-details > div'), { x: -8 }, { stagger: 0.05, delay: 0.3 });
}
