const $ = s => document.querySelector(s);
let content;

const fields = [
  ['photo', 'Profile photo', 'image'], ['name', 'Name'], ['role', 'Role'],
  ['status', 'Status'], ['intro', 'Short intro', 'area'], ['about', 'About', 'area'],
  ['location', 'Location'], ['email', 'Email'], ['phone', 'Phone'],
  ['skills', 'Skills (comma se alag karein)', 'area'], ['accent', 'Theme colour', 'color']
];
const lists = {
  services: [['title', 'Title'], ['text', 'Description', 'area']],
  projects: [['title', 'Title'], ['text', 'Description', 'area'], ['link', 'Link (https://...)'], ['image', 'Image', 'image']],
  socials: [['label', 'Name (GitHub, Instagram...)'], ['url', 'Link (https://...)']]
};

async function api(path, options) {
  const r = await fetch('/api/' + path, options);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data?.error || 'Request failed');
  return data;
}

async function compress(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob(
    b => b ? ok(b) : fail(new Error('Image process nahi hui')), 'image/jpeg', .85));
}

function field(obj, [key, title, type]) {
  const label = document.createElement('label');
  label.textContent = title;
  const input = document.createElement(type === 'area' ? 'textarea' : 'input');

  if (type === 'image') {
    const img = document.createElement('img');
    img.className = 'preview';
    img.alt = '';
    img.hidden = !obj[key];
    if (obj[key]) img.src = obj[key];
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.onchange = async () => {
      if (!input.files[0]) return;
      $('#save').disabled = true;
      $('#status').textContent = 'Uploading...';
      try {
        const body = await compress(input.files[0]);
        const result = await api('image', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body });
        obj[key] = result.url;
        img.src = result.url;
        img.hidden = false;
        $('#status').textContent = 'Uploaded. Ab Save dabayein.';
      } catch (e) { $('#status').textContent = e.message; }
      $('#save').disabled = false;
    };
    label.append(img, input);
    return label;
  }

  if (type === 'area') input.rows = 4;
  if (type === 'color') input.type = 'color';
  input.value = obj[key] || '';
  input.oninput = () => obj[key] = input.value;
  label.append(input);
  return label;
}

function button(text, action) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'btn'; b.textContent = text; b.onclick = action;
  return b;
}
function heading(text) {
  const h = document.createElement('h2');
  h.textContent = text;
  return h;
}

function draw() {
  const main = document.createElement('div');
  main.className = 'stack';
  main.append(...fields.map(f => field(content, f)));
  const nodes = [heading('Website details'), main];

  for (const [name, schema] of Object.entries(lists)) {
    const box = document.createElement('div');
    box.className = 'stack';
    content[name].forEach((item, i) => {
      const card = document.createElement('div');
      card.className = 'item';
      card.append(...schema.map(f => field(item, f)),
        button('Remove', () => { content[name].splice(i, 1); draw(); }));
      box.append(card);
    });
    box.append(button('+ Add', () => {
      content[name].push(Object.fromEntries(schema.map(([k]) => [k, ''])));
      draw();
    }));
    nodes.push(heading(name[0].toUpperCase() + name.slice(1)), box);
  }
  $('#editor').replaceChildren(...nodes);
}

async function openEditor() {
  const defaults = await (await fetch('/content.json')).json();
  content = { ...defaults, ...(await api('content') || {}) };
  draw();
  $('#login').hidden = true;
  $('#editor').hidden = $('#bar').hidden = false;
}

$('#login').onsubmit = async e => {
  e.preventDefault();
  $('#loginError').textContent = '';
  try {
    await api('login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(e.target)))
    });
    e.target.reset();
    await openEditor();
  } catch (err) { $('#loginError').textContent = err.message; }
};
$('#save').onclick = async () => {
  $('#status').textContent = 'Saving...';
  try {
    await api('content', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(content)
    });
    $('#status').textContent = 'Saved ✓';
  } catch (e) { $('#status').textContent = e.message; }
};
$('#logout').onclick = async () => {
  await api('logout', { method: 'POST' });
  location.reload();
};

api('me').then(openEditor).catch(() => $('#login').hidden = false);
