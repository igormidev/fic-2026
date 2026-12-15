import { pose } from './motion.js';
import { profileIndex, readLink, shareLink } from './links.js?v=4';
import { Playback } from './playback.js?v=4';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const words = {
  pt: {
    year: 'Retrospectiva',
    loading: 'Abrindo…',
    mute: 'Silenciar',
    unmute: 'Ativar som',
    play: 'Ouvir',
    share: 'Copiar link para começar por esta pessoa',
    copied: 'Link copiado!',
    retrying: 'Tentando de novo…',
    pause: 'Pausar',
    scroll: 'Próxima pessoa',
    back: 'Voltar ao início',
    position: 'Posição da narração',
    team: 'Pessoas da equipe',
    language: 'Idioma',
    retry: 'Falha na conexão. Tentando de novo…',
    months:
      'Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split(
        ' ',
      ),
  },
  ja: {
    year: '一年の振り返り',
    loading: '準備中…',
    mute: '消音する',
    unmute: '音を出す',
    play: '再生',
    share: 'この人のページを直接開けるリンクをコピー',
    copied: 'コピーしました！',
    retrying: '再試行中…',
    pause: '一時停止',
    scroll: '次のメンバーへ',
    back: '最初に戻る',
    position: '再生位置',
    team: 'チームメンバー',
    language: '言語',
    retry: '接続できません。再試行中…',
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
  people = [],
  active = -1,
  track,
  settle,
  animation;
const view = [],
  motions = new Map();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const snd = $('#narration');
const player = new Playback(snd, showPlayback);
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

async function fetchData(file) {
  const response = await fetch('./data/' + file, { signal: AbortSignal.timeout?.(15000) });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response;
}

function voice(i) {
  return './data/' + i + lang + '.mp3';
}

function requestedProfile() {
  const profile = readLink(location.hash, location.search, location.pathname);
  // Keep old Slack invitations working without retaining any access fragment.
  if (location.hash) {
    const url = new URL(location.href);
    if (location.hash.includes('/')) url.searchParams.set('inicio', profile);
    url.hash = '';
    history.replaceState(null, '', url);
  }
  return profile;
}

async function openSite() {
  const requested = requestedProfile();
  const early = /^[1-9]$/.test(requested) ? Number(requested) - 1 : -1;
  // Begin streaming even before the roster, photos or jaw samples are ready.
  if (early >= 0) player.select(voice(early));
  while (!people.length) {
    try {
      const data = await fetchData('people.json');
      people = await data.json();
    } catch {
      $('#loading').textContent = words[lang].retry;
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
  }
  const index = profileIndex(people, requested);
  people.forEach((p, i) => {
    view[i] = build(p, i);
  });
  portrait(index);
  $('main').replaceChildren(...view.map((v) => v.section));
  $('nav').replaceChildren(...view.map((v) => v.nav));
  $('#loading').hidden = true;
  $('main').hidden = false;
  translate();
  view[index].section.scrollIntoView({ behavior: 'instant', block: 'start' });
  select(index, true, index === early);
  view.forEach((_, i) => {
    if (i !== index) portrait(i);
  });
  // Font swaps can change both the layout and scrollY without user input.
  // Keep the selected face in view unless the visitor has taken over.
  const alignment = new AbortController();
  for (const input of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(input, () => alignment.abort(), {
      passive: true,
      signal: alignment.signal,
    });
  }
  document.fonts.ready.then(() => {
    const align = active === index && !alignment.signal.aborted;
    alignment.abort();
    fit();
    if (align) view[index].section.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
}

async function portrait(i) {
  const v = view[i];
  $('img', v.nav).src = './data/' + i + 's.webp';
  try {
    // Share a decoded resource between the paper texture mask and its matching
    // background. WebKit can lose a network-backed layer inside the SVG filter.
    const images = await Promise.all(
      ['a', 'b'].map(async (layer) => (await fetchData(i + layer + '.webp')).blob()),
    );
    [v.top, v.bottom].forEach((piece, n) => {
      piece.style.setProperty('--face', 'url("' + URL.createObjectURL(images[n]) + '")');
    });
  } catch {
    setTimeout(() => portrait(i), 5000);
  }
}

function build(p, i) {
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
  nav.onclick = () => jump(i);
  const top = $('.top', section),
    bottom = $('.bottom', section);
  const btn = $('.toggle', section),
    seek = $('input', section),
    next = $('.next', section);
  const share = $('.share', section);
  let notice;
  share.onclick = async () => {
    const url = shareLink(location.href, i + 1);
    try {
      await navigator.clipboard.writeText(url);
      const status = $('output', share);
      status.textContent = words[lang].copied;
      clearTimeout(notice);
      notice = setTimeout(() => (status.textContent = ''), 2100);
    } catch {
      window.prompt(words[lang].share, url);
    }
  };
  btn.onclick = () => {
    if (active !== i) {
      select(i, true);
      return;
    }
    if (player.state === 'playing' || player.state === 'starting') player.pause();
    else player.play();
  };
  seek.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    seek.value = String(
      Number(seek.value) +
        (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1) * (e.shiftKey ? 10 : 5),
    );
    seek.dispatchEvent(new Event('input'));
  };
  seek.oninput = () => {
    const at = Number(seek.value);
    if (active !== i) select(i, false);
    snd.currentTime = at;
    player.resume();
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
  $$('#languages button').forEach((el) =>
    el.setAttribute('aria-pressed', el.dataset.lang === lang),
  );
  label($('#languages'), 'language');
  label($('nav'), 'team');
  showMute();
  view.forEach(({ section, btn, next, seek }, i) => {
    label(btn, active === i && player.state === 'playing' ? 'pause' : 'play');
    label(next, i === people.length - 1 ? 'back' : 'scroll');
    label(seek, 'position');
    label($('.share', section), 'share');
    $('.share', section).title = w.share;
    $('.role', section).textContent = people[i].role[lang];
    $('.role-note', section).textContent = people[i].roleNote?.[lang] || '';
    seek.max = people[i][lang].duration;
    seek.value = 0;
    const board = $('.board', section);
    board.replaceChildren();
    people[i].months.forEach((lines, m) => {
      if (!lines.length) return;
      const card = document.createElement('li');
      card.className = 'month';
      card.style.cssText =
        '--r:' +
        tilts[m] +
        'deg;--skew:' +
        angles[m] +
        'deg;--pos:' +
        m * 17 +
        '%;--c:' +
        palette[m];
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
  const sections = view.map((v) => v.section);
  for (const el of sections) el.classList.remove('tight', 'dense');
  if (matchMedia('(min-width: 901px)').matches) {
    const room = window.innerHeight - $('header').offsetHeight + 1;
    for (const level of ['tight', 'dense']) {
      const tall = sections.filter((el) => el.offsetHeight > room);
      for (const el of tall) el.classList.add(level);
    }
  }
  view.forEach((v, i) => draw(i, Number(v.seek.value)));
}
function showMute() {
  $('#mute use').setAttribute('href', snd.muted ? '#silent' : '#sound');
  label($('#mute'), snd.muted ? 'unmute' : 'mute');
}
$('#mute').onclick = () => {
  snd.muted = !snd.muted;
  showMute();
  player.resume();
};
for (const b of $$('#languages button'))
  b.onclick = () => {
    if (b.dataset.lang === lang) return player.resume();
    lang = b.dataset.lang;
    storage.save('lang', lang);
    translate();
    if (active >= 0) jump(active);
    else if (snd.hasAttribute('src')) player.select(voice(Number(requestedProfile()) - 1));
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
function showPlayback(state) {
  if (active < 0) return;
  const on = state === 'playing';
  const v = view[active];
  if (state === 'starting') v.btn.setAttribute('aria-busy', 'true');
  else v.btn.removeAttribute('aria-busy');
  const hint = $('.hint', v.section);
  hint.hidden = state !== 'retrying';
  hint.textContent = hint.hidden ? '' : words[lang].retrying;
  if (state === 'ended') draw(active, people[active][lang].duration);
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
// User activation is local to this document. Handle ordinary interactions too,
// so blocked visitors never have to find a separate start control.
function activate(e) {
  if (!e.isTrusted || e.target.closest?.('button:not(.share)')) return;
  if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey || e.repeat)) return;
  player.resume();
}
for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) {
  document.addEventListener(type, activate, { passive: true, capture: true });
}
for (const type of ['online', 'focus', 'pageshow']) {
  window.addEventListener(type, () => player.resume());
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) player.resume();
});

async function loadMotion(name) {
  while (name === active + lang && !motions.has(name)) {
    try {
      const data = await fetchData(name + '.motion');
      motions.set(name, new Uint8Array(await data.arrayBuffer()));
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  if (name === active + lang) track = motions.get(name);
}

function select(i, autoplay, keepStream = false) {
  if (active >= 0) {
    showPlayback('idle');
    view[active].nav.removeAttribute('aria-current');
    draw(active, 0);
  }
  active = i;
  view[i].nav.setAttribute('aria-current', 'true');
  lastFrame = -1;
  track = motions.get(i + lang);
  if (keepStream) showPlayback(player.state);
  else player.select(voice(i), autoplay);
  draw(i, keepStream ? snd.currentTime : 0);
  if (!track) loadMotion(i + lang);
}
snd.ontimeupdate = () => {
  if (active >= 0 && !snd.ended) draw(active, snd.currentTime);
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
window.addEventListener('pagehide', (event) => {
  if (!event.persisted) player.pause();
});
history.scrollRestoration = 'manual';
window.addEventListener('hashchange', () => {
  if (people.length) jump(profileIndex(people, requestedProfile()));
});
translate();
openSite();
