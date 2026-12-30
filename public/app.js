const $ = s => document.querySelector(s);
const root = document.documentElement;
root.classList.add('js');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
const safeUrl = u => /^(https?:\/\/|\/(?!\/))/i.test(u || '') ? u : '';

async function loadContent() {
  const defaults = await (await fetch('/content.json')).json();
  try {
    const r = await fetch('/api/content');
    if (r.ok) return { ...defaults, ...(await r.json() || {}) };
  } catch {}
  return defaults;
}

function render(c) {
  document.querySelectorAll('[data-f]').forEach(n => n.textContent = c[n.dataset.f] || '');
  document.title = `${c.name} | Vibe Coder`;
  if (/^#[0-9a-f]{6}$/i.test(c.accent)) root.style.setProperty('--accent', c.accent);

  if (safeUrl(c.photo)) {
    const img = el('img');
    img.src = c.photo;
    img.alt = c.name;
    $('#photo').replaceChildren(img);
  }

  const skills = c.skills.split(',').map(s => s.trim()).filter(Boolean);
  if (skills.length) {
    const half = Array(3).fill(skills).flat();
    $('#skills').replaceChildren(...[...half, ...half].map(s => el('span', '', s + '  ✦')));
  }

  $('#serviceList').replaceChildren(...c.services.map(s => {
    const card = el('article', 'card reveal');
    card.append(el('h3', '', s.title), el('p', '', s.text));
    return card;
  }));

  $('#projectList').replaceChildren(...c.projects.map(p => {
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
  $('#phone').href = 'tel:' + c.phone.replace(/[^\d+]/g, '');

  $('#socials').replaceChildren(...c.socials.filter(s => safeUrl(s.url)).map(s => {
    const a = el('a', '', s.label);
    a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
    return a;
  }));

 const form = document.getElementById('contactForm');
if (form) {
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = (data.get('name') || '').toString().trim();
    const message = (data.get('message') || '').toString().trim();
    
    if (!name || !message) {
      alert('Please fill name and message');
      return;
    }
    
    const subject = encodeURIComponent('Project enquiry from ' + name);
    const body = encodeURIComponent('Name: ' + name + '\n\nMessage:\n' + message);
    const mailtoLink = `mailto:${c.email}?subject=${subject}&body=${body}`;
    
    // ye email app open karega
    window.location.href = mailtoLink;

    // agar email app open nahi hua to fallback
    setTimeout(() => {
      if (document.hasFocus()) {
        alert('If email app did not open, please email me directly at: ' + c.email);
      }
    }, 800);
  };
}
}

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
// Scroll progress
window.addEventListener('scroll', () => {
  const winScroll = document.documentElement.scrollTop;
  const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  document.getElementById('progress').style.width = (winScroll / height) * 100 + "%";
});
// Typing effect
const texts = ["npx create vibe-app --by sandeep", "Building fast. Shipping faster.", "AI + Clean Code = Magic ✨"];
let ti=0, ci=0, deleting=false;
const elTyping = document.getElementById('typing');
function typeLoop(){
  if(!elTyping) return;
  const full = texts[ti];
  elTyping.textContent = deleting ? full.substring(0, ci--) : full.substring(0, ci++);
  if(!deleting && ci > full.length){ setTimeout(()=> deleting=true, 1500); }
  else if(deleting && ci < 0){ deleting=false; ti=(ti+1)%texts.length; ci=0; }
  setTimeout(typeLoop, deleting ? 40 : 90);
}
typeLoop();
loadContent().then(render).catch(console.error).finally(() => {
  const observer = new IntersectionObserver(items => items.forEach(i => {
    if (i.isIntersecting) { i.target.classList.add('show'); observer.unobserve(i.target); }
  }), { threshold: .1 });
  document.querySelectorAll('.reveal').forEach(n => observer.observe(n));
});
// 3D Tilt
document.addEventListener('mousemove', (e)=>{
  document.querySelectorAll('.card').forEach(card=>{
    const rect = card.getBoundingClientRect();
    if(e.clientX > rect.left && e.clientX < rect.right && e.clientY > rect.top && e.clientY < rect.bottom){
      const x = (e.clientX - rect.left - rect.width/2) / 15;
      const y = (e.clientY - rect.top - rect.height/2) / 15;
      card.style.transform = `perspective(800px) rotateY(${x}deg) rotateX(${-y}deg) translateY(-6px)`;
    } else {
      card.style.transform = `perspective(800px) rotateY(0) rotateX(0)`;
    }
  });
});
