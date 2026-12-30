const $ = s => document.querySelector(s);
const root = document.documentElement;
root.classList.add('js');

let currentContent = null;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
const safeUrl = u => /^(https?:\/\/|\/(?!\/))/i.test(u || '') ? u : '';

function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) {
    t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    document.body.append(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 4500);
}

async function loadContent() {
  const defaults = await (await fetch('/content.json')).json();
  try {
    const r = await fetch('/api/content');
    if (r.ok) return { ...defaults, ...(await r.json() || {}) };
  } catch {}
  return defaults;
}

function render(c) {
  currentContent = c;
  document.querySelectorAll('[data-f]').forEach(n => n.textContent = c[n.dataset.f] || '');
  document.title = `${c.name} | Vibe Coder`;
  if (/^#[0-9a-f]{6}$/i.test(c.accent)) root.style.setProperty('--accent', c.accent);

  if (safeUrl(c.photo)) {
    const img = el('img');
    img.src = c.photo; img.alt = c.name;
    $('#photo').replaceChildren(img);
  }

  const skills = (c.skills || '').split(',').map(s => s.trim()).filter(Boolean);
  if (skills.length) {
    const half = Array(3).fill(skills).flat();
    $('#skills').replaceChildren(...[...half, ...half].map(s => el('span', '', s + '  ✦')));
  }

  $('#serviceList').replaceChildren(...(c.services || []).map(s => {
    const card = el('article', 'card reveal');
    card.append(el('h3', '', s.title), el('p', '', s.text));
    return card;
  }));

  $('#projectList').replaceChildren(...(c.projects || []).map(p => {
    const card = el('article', 'card project reveal');
    const image = safeUrl(p.image);
    const thumb = el(image ? 'img' : 'div', 'thumb', image ? '' : p.title);
    if (image) { thumb.src = image; thumb.alt = p.title; thumb.loading = 'lazy'; }
    const body = el('div', 'project-body');
    body.append(el('h3', '', p.title), el('p', '', p.text));
    if (safeUrl(p.link)) {
      const a = el('a', '', 'View project ↗');
      a.href = p.link; a.target = '_blank'; a.rel = 'noopener';
      body.append(a);
    }
    card.append(thumb, body);
    return card;
  }));

  $('#email').textContent = c.email;
  $('#email').href = 'mailto:' + c.email;
  $('#phone').textContent = c.phone;
  $('#phone').href = 'tel:' + (c.phone || '').replace(/[^\d+]/g, '');

  $('#socials').replaceChildren(...(c.socials || []).filter(s => safeUrl(s.url)).map(s => {
    const a = el('a', '', s.label);
    a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
    return a;
  }));
}

/* ---------- UI ---------- */
$('#theme').onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', root.dataset.theme);
};
$('#burger').onclick = () => {
  const open = $('#menu').classList.toggle('open');
  $('#burger').setAttribute('aria-expanded', open);
};
$('#menu').onclick = () => {
  $('#menu').classList.remove('open');
  $('#burger').setAttribute('aria-expanded', false);
};
$('#year').textContent = new Date().getFullYear();

/* ---------- Contact form (mailto + toast) ---------- */
const contactForm = document.getElementById('contactForm');
if (contactForm) {
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!currentContent || !currentContent.email) { alert('Email load nahi hua, refresh karo'); return; }
    const data = new FormData(contactForm);
    const name = (data.get('name') || '').toString().trim();
    const message = (data.get('message') || '').toString().trim();
    if (!name || !message) { alert('Name aur message bharo'); return; }
    const subject = encodeURIComponent('Project enquiry from ' + name);
    const body = encodeURIComponent('Name: ' + name + '\n\nMessage:\n' + message);
    toast('Email app khul raha hai ✓ Agar na khule to ' + currentContent.email + ' par seedha mail kar de');
    window.location.href = `mailto:${currentContent.email}?subject=${subject}&body=${body}`;
  });
}

/* ---------- WOW: scroll progress ---------- */
const progress = document.getElementById('progress');
function updateProgress() {
  if (!progress) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
}
window.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);
window.addEventListener('load', updateProgress);
updateProgress();

/* ---------- WOW: typing terminal ---------- */
const typingEl = document.getElementById('typing');
const typings = [
  'npx create vibe-app --by sandeep',
  'Building fast. Shipping faster.',
  'AI + Clean Code = Magic ✨'
];
let ti = 0, ci = 0, deleting = false;
function typeLoop() {
  if (!typingEl) return;
  const full = typings[ti];
  typingEl.textContent = full.slice(0, ci);
  if (!deleting) {
    if (ci < full.length) { ci++; setTimeout(typeLoop, 70); }
    else { deleting = true; setTimeout(typeLoop, 1400); }
  } else {
    if (ci > 0) { ci--; setTimeout(typeLoop, 35); }
    else { deleting = false; ti = (ti + 1) % typings.length; setTimeout(typeLoop, 300); }
  }
}
typeLoop();

/* ---------- WOW: 3D tilt cards ---------- */
if (!reduceMotion) {
  let tilted = null;
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const card = e.target.closest ? e.target.closest('.card') : null;
    if (tilted && tilted !== card) { tilted.style.transform = ''; tilted = null; }
    if (!card) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - .5;
    const py = (e.clientY - r.top) / r.height - .5;
    card.style.transform =
      `perspective(900px) rotateY(${(px * 8).toFixed(2)}deg) rotateX(${(-py * 8).toFixed(2)}deg) translateY(-6px)`;
    tilted = card;
  });
}

/* ---------- WOW: hero cursor glow ---------- */
const hero = document.querySelector('.hero');
if (hero && !reduceMotion) {
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    hero.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });
}

/* ---------- Load + reveal ---------- */
loadContent().then(render).catch(console.error).finally(() => {
  const observer = new IntersectionObserver(items => items.forEach(i => {
    if (!i.isIntersecting) return;
    const node = i.target;
    node.classList.add('show');
    observer.unobserve(node);
    setTimeout(() => node.classList.remove('reveal', 'show'), 900);
  }), { threshold: .1 });
  document.querySelectorAll('.reveal').forEach(n => observer.observe(n));
});
