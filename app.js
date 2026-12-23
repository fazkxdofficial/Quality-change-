// ===== Config: edit here =====
const CONFIG = {
  fileName: '@zanixd0xzbfazk',
  counter: 'https://abacus.jasoncameron.dev', // free counter service
  space: 'fazkxd-xzb-fazk-web',
  loadMs: 1600,
  closeMs: 1600,
};
const QUALITY = { '720p': 720, '1080p': 1080, '2K': 1440, '4K': 2160 };
const FPS = [30, 60, 120];

const $ = s => document.querySelector(s);
let file, media, url, quality = '1080p', fps = 60, showAll = false, busy = false;

/* Counter */
async function count(key, add, el) {
  try {
    const r = await fetch(`${CONFIG.counter}/${add ? 'hit' : 'get'}/${CONFIG.space}/${key}`);
    const { value = 0 } = await r.json();
    document.querySelectorAll(el).forEach(e => e.textContent = String(value).padStart(6, '0'));
  } catch {}
}
let seen = false;
try { seen = !!localStorage.seen; localStorage.seen = 1; } catch {}
count('views', !seen, '#views');
count('used', false, '.u');

/* Loading screen: slide 1 (art + 1-100%), then slide 2 (thanks + links) */
function run(ms, step, done) {
  const start = performance.now();
  (function tick(now) {
    const p = Math.min(1, Math.max(0, (now - start) / ms));
    step(p);
    p < 1 ? requestAnimationFrame(tick) : done();
  })(start);
}
run(CONFIG.loadMs, p => {
  const n = Math.max(1, Math.round(p * 100));
  $('#pct').textContent = n + '%';
  $('#bar').value = n;
}, () => {
  $('#s1').hidden = true;
  $('#s2').hidden = false;
  run(CONFIG.closeMs, p => $('#bar2').value = p * 100, () => {
    $('#bar2').hidden = true;
    $('#close').hidden = false;
  });
});
$('#close').onclick = () => $('#load').hidden = true;

/* Options */
function chips(box, list, current, pick) {
  box.replaceChildren(...list.map(v => {
    const b = document.createElement('button');
    b.textContent = typeof v === 'number' ? v + ' fps' : v;
    b.setAttribute('aria-pressed', v === current);
    b.onclick = () => { pick(v); draw(); };
    return b;
  }));
}
function draw() {
  chips($('#q'), showAll ? Object.keys(QUALITY) : [quality], quality, v => quality = v);
  const more = document.createElement('button');
  more.textContent = showAll ? 'Hide' : 'View all';
  more.onclick = () => { showAll = !showAll; draw(); };
  $('#q').append(more);
  chips($('#fps'), FPS, fps, v => fps = v);
  info();
}
const isVideo = () => media && media.tagName === 'VIDEO';
function size() {
  const w = media.videoWidth || media.naturalWidth, h = media.videoHeight || media.naturalHeight;
  const k = QUALITY[quality] / Math.min(w, h); // short side, so portrait works too
  return [w, h, Math.round(w * k / 2) * 2, Math.round(h * k / 2) * 2];
}
function info() {
  if (!media) return;
  const [w, h, ow, oh] = size();
  const rows = [
    ['Type', isVideo() ? 'Video' : 'Photo'], ['File', file.name],
    ['Size', (file.size / 1048576).toFixed(2) + ' MB'],
    ['Original', `${w} × ${h}`], ['Output', `${ow} × ${oh}`],
    ...(isVideo() ? [['Frame rate', fps + ' fps'], ['Length', media.duration.toFixed(1) + ' s']] : []),
    ['Date', new Date(file.lastModified).toLocaleString()],
  ];
  $('#info').replaceChildren(...rows.flatMap(([a, b]) => {
    const t = document.createElement('dt'), d = document.createElement('dd');
    t.textContent = a; d.textContent = b;
    return [t, d];
  }));
}

/* File */
$('#file').onchange = e => {
  if (busy || !e.target.files[0]) return;
  file = e.target.files[0];
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(file);
  const video = file.type.startsWith('video') || /\.(mkv|mov|mp4|webm)$/i.test(file.name);
  const el = document.createElement(video ? 'video' : 'img');
  media = null;
  $('#opts').hidden = $('#info').hidden = true;
  $('#msg').textContent = '';
  el[video ? 'onloadedmetadata' : 'onload'] = () => {
    media = el;
    $('#opts').hidden = $('#info').hidden = false;
    $('#fpsBox').hidden = !video;
    draw();
  };
  el.onerror = () => $('#preview').textContent = 'This browser can’t open that file. Try MP4, PNG or JPG.';
  if (video) { el.controls = true; el.playsInline = true; el.preload = 'metadata'; }
  el.src = url;
  $('#preview').replaceChildren(el);
};

/* Export */
function save(blob, ext) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${CONFIG.fileName}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  count('used', true, '.u');
  $('#msg').textContent = 'Saved as ' + a.download;
}
function canvasFor() {
  const c = document.createElement('canvas');
  [, , c.width, c.height] = size();
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  return [c, g];
}
function photo() {
  const [c, g] = canvasFor();
  g.drawImage(media, 0, 0, c.width, c.height);
  const jpg = /jpe?g$/i.test(file.type);
  c.toBlob(b => b ? save(b, jpg ? 'jpg' : 'png') : $('#msg').textContent = 'Too large for this device. Pick a lower quality.',
    jpg ? 'image/jpeg' : 'image/png', 0.95);
}
async function video() {
  const v = media, [c, g] = canvasFor();
  let timer, ac;
  busy = true;
  $('#go').disabled = true;
  $('#work').hidden = false;
  $('#msg').textContent = 'Converting. Keep this tab open.';
  try {
    const stream = c.captureStream(fps);
    ac = new AudioContext();
    const out = ac.createMediaStreamDestination();
    ac.createMediaElementSource(v).connect(out);
    out.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const mimeType = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: Math.min(c.width * c.height * fps * 0.1, 60e6) });
    const parts = [];
    rec.ondataavailable = e => parts.push(e.data);
    const stopped = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = no; });
    v.currentTime = 0;
    await ac.resume();
    await v.play();
    rec.start(1000);
    timer = setInterval(() => {
      g.drawImage(v, 0, 0, c.width, c.height);
      $('#work').value = v.currentTime / v.duration;
    }, 1000 / fps);
    v.onended = () => rec.state !== 'inactive' && rec.stop();
    await stopped;
    save(new Blob(parts, { type: mimeType }), mimeType.includes('mp4') ? 'mp4' : 'webm');
  } catch {
    $('#msg').textContent = 'Conversion failed. Choose the file again or pick a lower quality.';
  }
  clearInterval(timer);
  ac && ac.close();
  busy = false;
  $('#go').disabled = false;
  $('#work').hidden = true;
  // a video element can only be connected to audio once, so reload it
  const fresh = v.cloneNode();
  fresh.onloadedmetadata = () => { media = fresh; };
  v.replaceWith(fresh);
}
$('#go').onclick = () => !busy && media && (isVideo() ? video() : photo());
