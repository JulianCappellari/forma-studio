import { demoCutouts, demoPortraits, portrait } from './portraits.mjs';
import { api, html, money } from './ui.mjs';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { gsap, ScrollTrigger, SplitText, DrawSVGPlugin, Flip, Lenis, EmblaCarousel } = window;
const moving = !still && gsap && ScrollTrigger;
const $ = selector => document.querySelector(selector);
const first = member => member.name.split(' ')[0];
const toneOf = (member, demo) => (demo && demoPortraits.get(member?.id)) || '';
const setTone = tone => { document.body.dataset.tone = tone; };

// El recorte sin fondo, o las iniciales si la ficha no tiene foto.
function figure(member, demo, className) {
  const source = demo && demoCutouts.get(member.id);
  return source ? `<img class="${className}" src="${source}" width="1122" height="1402" alt="">` : portrait(member, false, className);
}

function column(member, demo) {
  return `<a class="hero-person" href="/reservar?con=${encodeURIComponent(member.id)}" data-tone-of="${toneOf(member, demo)}">
    <span class="hero-cut">${figure(member, demo, 'hero-img')}</span>
    <span class="hero-tag"><span class="hero-tag-action">Reservar con </span>${html(first(member))}</span>
  </a>`;
}

function slide(member, services, demo) {
  const own = services.filter(item => member.serviceIds.includes(item.id));
  return `<article class="showcase-slide" data-slide="${toneOf(member, demo)}">
    <span class="slide-name" aria-hidden="true">${html(first(member))}</span>
    <div class="slide-figure">${figure(member, demo, 'slide-img')}</div>
    <div class="slide-copy">
      <h3>${html(member.name)}</h3>
      <p>${html(member.role)}</p>
      <ul>${own.map(item => `<li><span>${html(item.name)}</span><span>${money(item.price)}</span></li>`).join('')}</ul>
      <a class="button button-primary" href="/reservar?con=${encodeURIComponent(member.id)}">Reservar con ${html(first(member))}</a>
    </div>
  </article>`;
}

const bookUrl = (servicio, con = '') => `/reservar?${new URLSearchParams(con ? { servicio, con } : { servicio })}`;

function serviceRow(item, team) {
  const who = team.filter(member => member.serviceIds.includes(item.id));
  return `<li data-who="${who.map(member => html(member.id)).join(' ')}" data-flip-id="${html(item.id)}">
    <div><h3>${html(item.name)}</h3><p>${html(item.description || '')}</p><small>${item.duration} min con ${html(who.map(first).join(', '))}</small></div>
    <strong>${money(item.price)}</strong>
    <a class="button button-secondary service-book" data-service-link="${html(item.id)}" href="${bookUrl(item.id)}" aria-label="Reservar ${html(item.name)}">Reservar</a></li>`;
}

const chip = (id, label, pressed) => `<button type="button" class="chip" data-id="${html(id)}" aria-pressed="${pressed}">${html(label)}</button>`;

// Carrusel con Embla y pestañas por nombre. Sin la librería queda como una fila con encastre.
function carousel(team) {
  const viewport = $('[data-viewport]');
  const tabs = $('[data-tabs]');
  if (!EmblaCarousel) {
    viewport.classList.add('is-native');
    return;
  }
  tabs.innerHTML = team.map((member, index) => chip(String(index), first(member), index === 0)).join('');
  const embla = EmblaCarousel(viewport, { align: 'start', duration: 32 });
  const sync = () => {
    const index = embla.selectedScrollSnap();
    [...tabs.children].forEach((tab, position) => tab.setAttribute('aria-pressed', String(position === index)));
  };
  tabs.addEventListener('click', event => {
    const tab = event.target.closest('button');
    if (tab) embla.scrollTo(Number(tab.dataset.id), still);
  });
  embla.on('select', sync);
  sync();
}

// Filtro de servicios: GSAP Flip desliza cada fila a su nuevo lugar.
function filter(team) {
  const bar = $('[data-filter]');
  const list = $('[data-services]');
  const cta = $('[data-filter-cta]');
  bar.innerHTML = chip('', 'Todo el equipo', true) + team.map(member => chip(member.id, first(member), false)).join('');
  bar.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    const rows = [...list.children];
    if (moving && Flip) {
      gsap.registerPlugin(Flip);
      Flip.killFlipsOf(rows);
    }
    const before = moving && Flip ? Flip.getState(rows) : null;
    for (const other of bar.children) other.setAttribute('aria-pressed', String(other === button));
    const member = team.find(item => item.id === button.dataset.id);
    for (const row of rows) row.hidden = Boolean(member) && !row.dataset.who.split(' ').includes(member.id);
    cta.hidden = !member;
    for (const link of list.querySelectorAll('[data-service-link]')) link.href = bookUrl(link.dataset.serviceLink, member?.id);
    if (member) {
      cta.textContent = `Reservar con ${first(member)}`;
      cta.href = `/reservar?con=${encodeURIComponent(member.id)}`;
    }
    if (before) {
      Flip.from(before, {
        duration: 0.55, ease: 'power3.inOut', onComplete: () => ScrollTrigger.refresh(),
        onEnter: entering => gsap.fromTo(entering, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.15, clearProps: 'opacity' }),
      });
    }
  });
}

// El ambiente toma el color de la persona señalada en el muro o visible en el equipo.
function tones() {
  const wall = $('[data-hero]');
  const point = event => {
    const panel = event.target.closest('.hero-panel');
    if (panel) setTone(panel.dataset.toneOf);
  };
  wall.addEventListener('pointerover', point);
  wall.addEventListener('focusin', point);
  wall.addEventListener('pointerleave', () => setTone(''));
  wall.addEventListener('focusout', () => setTone(''));
  const seen = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) setTone(entry.target.dataset.slide);
      else if (entry.target.dataset.slide === document.body.dataset.tone) setTone('');
    }
  }, { threshold: 0.6 });
  for (const node of document.querySelectorAll('[data-slide]')) seen.observe(node);
}

// Portada con profundidad: cada persona y el fondo se mueven a distinta velocidad.
function stage() {
  const cuts = gsap.utils.toArray('.hero-cut');
  if (!cuts.length) return;
  gsap.from(cuts, { yPercent: 40, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.14, delay: 0.15 });
  cuts.forEach((cut, index) => gsap.to(cut, {
    y: [36, 78, 52][index % 3], ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  }));
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const layers = [['[data-backdrop]', -10], ...cuts.map((cut, index) => [cut, [12, 24, 16][index % 3]])]
    .map(([target, depth]) => [gsap.quickTo(target, 'x', { duration: 0.8, ease: 'power3.out' }), depth]);
  $('.hero-stage').addEventListener('pointermove', event => {
    const box = event.currentTarget.getBoundingClientRect();
    const offset = (event.clientX - box.left) / box.width - 0.5;
    for (const [move, depth] of layers) move(offset * depth * 2);
  });
}

// Recorrido del salón: en pantallas anchas el scroll vertical avanza las fotos en horizontal.
function tour() {
  const section = $('[data-tour]');
  if (section.hidden) return;
  gsap.matchMedia().add('(min-width: 761px)', () => {
    const track = section.querySelector('.tour-track');
    const distance = () => Math.max(0, track.scrollWidth - track.parentElement.clientWidth);
    section.classList.add('is-pinned');
    gsap.to(track, {
      x: () => -distance(), ease: 'none',
      scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: true, invalidateOnRefresh: true, refreshPriority: 1 },
    });
    return () => section.classList.remove('is-pinned');
  });
}

function motion() {
  if (!moving) return;
  gsap.registerPlugin(ScrollTrigger);
  if (Lenis) {
    const lenis = new Lenis({ anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  if (SplitText) {
    gsap.registerPlugin(SplitText);
    for (const [selector, trigger] of [['.hero h1', null], ['.salon-closing h2', '.salon-closing']]) {
      SplitText.create(selector, {
        type: 'words,lines', mask: 'lines', autoSplit: true,
        onSplit: split => gsap.from(split.words, {
          yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.08,
          scrollTrigger: trigger ? { trigger, start: 'top 70%', once: true } : undefined,
        }),
      });
    }
  }
  stage();
  tour();
  // Cada paso se enciende cuando la línea llega a él.
  for (const step of gsap.utils.toArray('.steps-body li')) {
    ScrollTrigger.create({ trigger: step, start: 'top 70%', onToggle: self => step.classList.toggle('is-ahead', !self.isActive && self.progress === 0) });
    step.classList.toggle('is-ahead', step.getBoundingClientRect().top > innerHeight * 0.7);
  }
  if (DrawSVGPlugin) {
    gsap.registerPlugin(DrawSVGPlugin);
    gsap.from('.steps-line path', { drawSVG: 0, ease: 'none', scrollTrigger: { trigger: '.steps-body', start: 'top 75%', end: 'bottom 55%', scrub: true } });
  }
}

async function load() {
  try {
    const { team, services, demo } = await api('/api/public/catalog');
    const bookable = team.filter(member => services.some(item => member.serviceIds.includes(item.id)));
    if (demo) for (const node of document.querySelectorAll('[data-demo], [data-tour], [data-chair]')) node.hidden = false;
    $('[data-hero]').innerHTML = bookable.slice(0, 4).map(member => column(member, demo)).join('');
    $('[data-faces]').innerHTML = demo ? bookable.slice(0, 4).map(member => portrait(member, demo, 'closing-face')).join('') : '';
    $('[data-team]').innerHTML = bookable.length
      ? bookable.map(member => slide(member, services, demo)).join('')
      : '<p>Las reservas online todavía no están abiertas.</p>';
    $('[data-services]').innerHTML = services.map(item => serviceRow(item, bookable)).join('');
    if (bookable.length) {
      carousel(bookable);
      filter(bookable);
      tones();
    }
  } catch (error) {
    $('[data-team]').innerHTML = `<p role="alert">${html(error.message)}</p>`;
    $('.salon-services').hidden = true;
  }
  await document.fonts.ready;
  motion();
}

load();
