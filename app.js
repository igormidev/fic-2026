import { pose } from './motion.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const words = {
  pt: {
    year: 'Retrospectiva',
    code: 'Código da equipe',
    enter: 'Entrar',
    loading: 'Abrindo…',
    mute: 'Silenciar',
    unmute: 'Ativar som',
    play: 'Ouvir',
    pause: 'Pausar',
    scroll: 'Próxima pessoa',
    back: 'Voltar ao início',
    position: 'Posição da narração',
    team: 'Pessoas da equipe',
    language: 'Idioma',
    error: 'Confira o código da equipe.',
    retry: 'Falha na conexão. Tente de novo.',
    months:
      'Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split(
        ' ',
      ),
  },
  ja: {
    year: '一年の振り返り',
    code: 'チームの合言葉',
    enter: '開く',
    loading: '準備中…',
    mute: '消音する',
    unmute: '音を出す',
    play: '再生',
    pause: '一時停止',
    scroll: '次のメンバーへ',
    back: '最初に戻る',
    position: '再生位置',
    team: 'チームメンバー',
    language: '言語',
    error: '合言葉を確認してください。',
    retry: '接続できません。もう一度お試しください。',
    months: Array.from({ length: 12 }, (_, i) => i + 1 + '月'),
  },
};
const storage = {
  read(k) {
    try {
      return localStorage.getItem('fic26.' + k);
    } catch {
      return null;
    }
  },
  save(k, v) {
    try {
      localStorage.setItem('fic26.' + k, v);
    } catch {
      /* Private browsing */
    }
  },
};
function language() {
  const saved = storage.read('lang');
  if (saved === 'ja' || saved === 'pt') return saved;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone === 'Asia/Tokyo') return 'ja';
  if (
    /^(Brazil\/|America\/(Araguaina|Bahia|Belem|Boa_Vista|Campo_Grande|Cuiaba|Eirunepe|Fortaleza|Maceio|Manaus|Noronha|Porto_Velho|Recife|Rio_Branco|Santarem|Sao_Paulo)$)/.test(
      zone,
    )
  )
    return 'pt';
  return (
    navigator.languages
      ?.find((l) => /^(ja|pt)\b/i.test(l))
      ?.slice(0, 2)
      .toLowerCase() || 'pt'
  );
}
let lang = language(),
  muted = storage.read('muted') === '1',
  key,
  people = [],
  active = -1,
  serial = 0;
let desired = false,
  playing = false,
  track,
  loaded = false,
  settle,
  animation;
const view = [],
  cache = new Map(),
  encoder = new TextEncoder();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const snd = new Audio();
snd.preload = 'auto';
snd.muted = muted;
const time = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const label = (el, id) => el.setAttribute('aria-label', words[lang][id]);
const pad = (i) => String(i + 1).padStart(2, '0');
const palette = [
  '#ffe889',
  '#bde1f5',
  '#fac0ad',
  '#cdebc4',
  '#ffed9d',
  '#f7c7d7',
  '#c8e2fa',
  '#fbc5a6',
  '#caead5',
  '#fbc8d3',
  '#ffea8a',
  '#c5dff4',
];
const tilts = [-2.3, 1.6, -1.3, 1.4, -1.7, 2, -1.5, 1.3, -2.1, 1.9, -1, 1.6];
const angles = [-5, 7, -4, 5, -8, 4, -4, 6, -8, 6, -5, 5];
const colors = [
  '#ff4d15',
  '#43a9c7',
  '#ffbb19',
  '#f2697a',
  '#5cbc91',
  '#4ca5db',
  '#ef6438',
  '#feb72e',
  '#66b897',
];

async function fetchFile(name) {
  const res = await fetch('./data/' + name + '.bin');
  if (!res.ok) throw new Error('asset');
  return new Uint8Array(await res.arrayBuffer());
}
async function decode(name, bytes) {
  const data = bytes || (await fetchFile(name));
  const value = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: data.subarray(0, 12), additionalData: encoder.encode(name) },
    key,
    data.subarray(12),
  );
  return new Uint8Array(value);
}
async function enter(password, gesture) {
  if (!password || $('#gate button').disabled) return;
  $('#gate button').disabled = true;
  $('#gate button').textContent = words[lang].loading;
  $('#gate').setAttribute('aria-busy', 'true');
  $('#error').textContent = '';
  if (gesture) prime();
  try {
    const sealed = await fetchFile('book');
    const raw = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
      'deriveKey',
    ]);
    key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: sealed.subarray(0, 16), iterations: 600000 },
      raw,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    people = JSON.parse(new TextDecoder().decode(await decode('book', sealed.subarray(16))));
    $('#code').value = '';
    await Promise.all(
      people.map(async (p, i) => {
        const images = await Promise.all(
          ['a', 'b', 's'].map(async (layer) =>
            URL.createObjectURL(new Blob([await decode(i + layer)], { type: 'image/webp' })),
          ),
        );
        view[i] = build(p, i, images);
      }),
    );
    $('main').replaceChildren(...view.map((v) => v.section));
    $('nav').replaceChildren(...view.map((v) => v.nav));
    $('#entry').hidden = true;
    $('main').hidden = false;
    document.body.classList.remove('locked');
    translate();
    window.scrollTo(0, 0);
    select(0, true);
    document.fonts.ready.then(fit);
  } catch (e) {
    $('#error').textContent = words[lang][e.name === 'OperationError' ? 'error' : 'retry'];
    $('#code').focus();
  } finally {
    $('#gate button').disabled = false;
    $('#gate button').textContent = words[lang].enter;
    $('#gate').removeAttribute('aria-busy');
  }
}
// A user gesture on the team code form permits the same player to start after decryption.
function prime() {
  if (snd.src) return;
  snd.src = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';
  snd.play().catch(() => {});
}
$('#gate').onsubmit = (e) => {
  e.preventDefault();
  enter($('#code').value.trim(), true);
};
function build(p, i, [a, b, s]) {
  const section = $('#person').content.firstElementChild.cloneNode(true);
  section.id = 'member-' + (i + 1);
  const name = $('h2', section);
  name.id = 'name-' + i;
  section.setAttribute('aria-labelledby', name.id);
  $('span', name).textContent = p.name;
  if (p.name.length >= 15) section.classList.add(p.name.length >= 17 ? 'xlong' : 'long');
  section.style.setProperty('--color', colors[i]);
  const nav = document.createElement('button');
  nav.type = 'button';
  nav.setAttribute('aria-label', p.name);
  nav.style.setProperty('--delay', -i * 0.31 + 's');
  nav.innerHTML = '<img alt=""><svg aria-hidden="true"><use href="#circle"/></svg>';
  $('img', nav).src = s;
  nav.onclick = () => jump(i);
  const top = $('.top', section),
    bottom = $('.bottom', section);
  top.style.setProperty('--face', 'url("' + a + '")');
  bottom.style.setProperty('--face', 'url("' + b + '")');
  const btn = $('.toggle', section),
    seek = $('input', section),
    next = $('.next', section);
  btn.onclick = () => {
    if (active !== i) {
      select(i, true);
      return;
    }
    if (playing || (desired && loaded)) {
      desired = false;
      snd.pause();
      update(false);
    } else {
      desired = true;
      if (loaded) start(serial);
      else if (!btn.hasAttribute('aria-busy')) select(i, true);
    }
  };
  seek.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    seek.value = String(
      Number(seek.value) + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1) * (e.shiftKey ? 10 : 5),
    );
    seek.dispatchEvent(new Event('input'));
  };
  seek.oninput = () => {
    const at = Number(seek.value);
    if (active !== i) select(i, false);
    if (loaded) snd.currentTime = at;
    draw(i, at);
  };
  $('.count span', section).textContent = pad(i) + ' / ' + String(people.length).padStart(2, '0');
  next.onclick = () => jump((i + 1) % people.length);
  return {
    section,
    nav,
    btn,
    seek,
    next,
    top,
    bottom,
    head: $('.head', section),
    canvas: $('canvas', section),
  };
}
function translate() {
  const w = words[lang];
  document.documentElement.lang = lang === 'ja' ? 'ja' : 'pt-BR';
  document.title = 'FIC • ' + w.year + ' 2026';
  $$('[data-i18n]').forEach((el) => (el.textContent = w[el.dataset.i18n]));
  $$('#languages button').forEach((el) => el.setAttribute('aria-pressed', el.dataset.lang === lang));
  label($('#languages'), 'language');
  label($('nav'), 'team');
  showMute();
  view.forEach(({ section, btn, next, seek }, i) => {
    label(btn, active === i && playing ? 'pause' : 'play');
    label(next, i === people.length - 1 ? 'back' : 'scroll');
    label(seek, 'position');
    seek.max = people[i][lang].duration;
    seek.value = 0;
    const board = $('.board', section);
    board.replaceChildren();
    people[i].months.forEach((lines, m) => {
      if (!lines.length) return;
      const card = document.createElement('li');
      card.className = 'month';
      card.style.cssText =
        '--r:' + tilts[m] + 'deg;--skew:' + angles[m] + 'deg;--pos:' + m * 17 + '%;--c:' + palette[m];
      card.innerHTML =
        '<i class="tape"></i><h3></h3><span class="num" aria-hidden="true"></span><ul></ul>';
      $('h3', card).textContent = w.months[m];
      $('.num', card).textContent = pad(m);
      for (const item of lines) {
        const line = document.createElement('li');
        line.textContent = item[lang];
        $('ul', card).append(line);
      }
      board.append(card);
    });
  });
  fit();
}
function fit() {
  const lines = $$('.month li');
  for (const line of lines) line.style.fontSize = '';
  const overflow = lines
    .filter((l) => l.scrollWidth > l.clientWidth + 1)
    .map((l) => [l, l.clientWidth / l.scrollWidth]);
  for (const [l, scale] of overflow) l.style.fontSize = scale * 0.989 + 'em';
  view.forEach((v, i) => draw(i, Number(v.seek.value)));
}
function showMute() {
  $('#mute use').setAttribute('href', muted ? '#silent' : '#sound');
  label($('#mute'), muted ? 'unmute' : 'mute');
}
$('#mute').onclick = () => {
  muted = !muted;
  snd.muted = muted;
  storage.save('muted', muted ? '1' : '0');
  showMute();
  if (!muted && !playing && loaded && snd.currentTime === 0 && desired) start(serial);
};
for (const b of $$('#languages button'))
  b.onclick = () => {
    if (b.dataset.lang === lang) return;
    lang = b.dataset.lang;
    storage.save('lang', lang);
    $('#error').textContent = '';
    translate();
    if (active >= 0) {
      if (matchMedia('(max-width: 900px)').matches)
        view[active].section.scrollIntoView({ behavior: 'instant', block: 'start' });
      select(active, true);
    }
  };
function draw(i, t) {
  const v = view[i],
    record = people[i][lang];
  const [elapsed, total] = $$('.times span', v.section);
  elapsed.textContent = time(t >= record.duration - 0.035 ? Math.round(record.duration) : t);
  total.textContent = time(Math.round(record.duration));
  v.seek.value = t;
  v.seek.setAttribute('aria-valuetext', elapsed.textContent + ' / ' + total.textContent);
  const c = v.canvas,
    ctx = c.getContext('2d'),
    dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = c.clientWidth,
    height = c.clientHeight;
  if (!width || !height) return;
  if (c.width !== Math.round(width * dpr) || c.height !== Math.round(height * dpr)) {
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const count = Math.max(1, Math.floor(width / 4.8)),
    stride = width / count,
    progress = t / record.duration;
  ctx.lineWidth = Math.max(2.3, stride * 0.57);
  ctx.lineCap = 'round';
  for (let j = 0; j < count; j++) {
    const x = (j + 0.5) * stride,
      l = Math.floor((j / count) * record.wave.length),
      r = Math.floor(((j + 1) / count) * record.wave.length);
    const amplitude = Math.max(...record.wave.slice(l, Math.max(l + 1, r))) / 100;
    const h = Math.min(height - 5, 1.5 + height * 0.9 * amplitude ** 1.55);
    ctx.strokeStyle = j / count < progress ? '#f34810' : '#282923';
    ctx.beginPath();
    ctx.moveTo(x, (height - h) / 2);
    ctx.lineTo(x, (height + h) / 2);
    ctx.stroke();
  }
}
function face(i, t, on) {
  const v = view[i],
    p = pose(t, track, on, i, reduced.matches);
  v.top.style.transform = 'translateY(' + p.y * 100 + '%)';
  v.bottom.style.transform = 'translateY(' + (p.y + p.jaw) * 100 + '%)';
  v.head.style.transform = 'rotate(' + p.angle + 'deg)';
}
function update(on) {
  if (active < 0) return;
  playing = on;
  const v = view[active];
  label(v.btn, on ? 'pause' : 'play');
  $('use', v.btn).setAttribute('href', on ? '#pause' : '#play');
  cancelAnimationFrame(animation);
  if (on) frame();
  else face(active, 0, false);
}
let lastFrame = -1;
function frame() {
  const t = snd.currentTime;
  if (Math.round(t * 50) !== lastFrame) {
    lastFrame = Math.round(t * 50);
    face(active, t, true);
  }
  animation = requestAnimationFrame(frame);
}
async function start(token) {
  if (token !== serial || !desired || !loaded) return;
  try {
    await snd.play();
    if (token === serial && desired) update(true);
  } catch {
    if (token === serial) {
      desired = false;
      update(false);
    }
  }
}
function speech(i, l) {
  const name = i + l;
  if (!cache.has(name))
    cache.set(
      name,
      decode(name)
        .then((data) => {
          const end = Math.round(people[i][l].duration * 400);
          return {
            motion: data.subarray(0, end),
            url: URL.createObjectURL(new Blob([data.subarray(end)], { type: 'audio/mpeg' })),
          };
        })
        .catch((error) => {
          cache.delete(name);
          throw error;
        }),
    );
  return cache.get(name);
}
async function select(i, autoplay) {
  const id = ++serial,
    locale = lang;
  desired = autoplay;
  loaded = false;
  snd.pause();
  if (active >= 0) {
    update(false);
    view[active].btn.removeAttribute('aria-busy');
    view[active].nav.removeAttribute('aria-current');
    draw(active, 0);
  }
  active = i;
  const v = view[i];
  v.nav.setAttribute('aria-current', 'true');
  v.btn.setAttribute('aria-busy', 'true');
  draw(i, 0);
  try {
    // An earlier request may resolve after a portrait or language change.
    const media = await speech(i, locale);
    if (id !== serial) return;
    lastFrame = -1;
    track = media.motion;
    snd.src = media.url;
    snd.muted = muted;
    loaded = true;
    if (Number(v.seek.value) > 0) snd.currentTime = Number(v.seek.value);
    if (desired) start(id);
    if (i + 1 < people.length) speech(i + 1, locale).catch(() => {});
    speech(i, locale === 'pt' ? 'ja' : 'pt').catch(() => {});
  } catch {
    if (id === serial) {
      desired = false;
      update(false);
      label(v.btn, 'retry');
    }
  } finally {
    if (id === serial) v.btn.removeAttribute('aria-busy');
  }
}
snd.ontimeupdate = () => {
  if (loaded && active >= 0) draw(active, snd.currentTime);
};
snd.onended = () => {
  if (!loaded || !snd.ended || !Number.isFinite(snd.duration)) return;
  desired = false;
  update(false);
  draw(active, people[active][lang].duration);
};
snd.onpause = () => {
  if (snd.paused && playing) update(false);
};
function jump(i) {
  clearTimeout(settle);
  view[i].section.scrollIntoView({ behavior: 'instant', block: 'start' });
  select(i, true);
}
function syncScroll() {
  if ($('main').hidden) return;
  const center = ($('header').offsetHeight + innerHeight) * 0.5;
  const i = view.findIndex((v) => v.section.getBoundingClientRect().bottom > center);
  if (i >= 0 && active !== i) select(i, true);
}
window.addEventListener(
  'scroll',
  () => {
    clearTimeout(settle);
    settle = setTimeout(syncScroll, 115);
  },
  { passive: true },
);
let sizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(sizeTimer);
  sizeTimer = setTimeout(fit, 125);
});
window.addEventListener('pagehide', () => {
  desired = false;
  snd.pause();
});
history.scrollRestoration = 'manual';
translate();
const fragment = location.hash.slice(1);
if (fragment) {
  history.replaceState(null, '', location.pathname + location.search);
  enter(fragment, false);
}
