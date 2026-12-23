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
let file, media, url, quality = '1080p', fps = 30, showAll = false, busy = false;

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
  lock($('#s2'), () => $('#load').hidden = true);
});

// Close button unlocks after CONFIG.closeMs
function lock(card, onClose) {
  const count = card.querySelector('.count'), wait = card.querySelector('.wait'), btn = card.querySelector('.close');
  btn.hidden = true;
  count.hidden = wait.hidden = false;
  btn.onclick = onClose;
  run(CONFIG.closeMs, p => {
    const s = Math.ceil((1 - p) * CONFIG.closeMs / 1000);
    count.textContent = s;
    wait.textContent = `Close unlocks in ${s}s`;
  }, () => {
    count.hidden = wait.hidden = true;
    btn.hidden = false;
  });
}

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
// Settings above about 1080p60 get a warning on phones
const PHONE = matchMedia('(pointer: coarse)').matches;
function ok(q, f) {
  if (!PHONE || !isVideo()) return true;
  const w = media.videoWidth, h = media.videoHeight, k = QUALITY[q] / Math.min(w, h);
  const px = w * h * k * k;
  return px <= 2.8e6 && px * f <= 1920 * 1080 * 60;
}
function draw() {
  chips($('#q'), showAll ? Object.keys(QUALITY) : [quality], quality, v => quality = v);
  const more = document.createElement('button');
  more.textContent = showAll ? 'Hide' : 'View all';
  more.onclick = () => { showAll = !showAll; draw(); };
  $('#q').append(more);
  chips($('#fps'), FPS, fps, v => fps = v);
  $('#limit').hidden = ok(quality, fps);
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
  stopDemo();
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

/* Low preview: small 360p view, nothing is recorded */
let demoRun = 0;
function stopDemo() {
  demoRun++;
  $('#demoView').hidden = true;
}
$('#demo').onclick = () => {
  if (busy || !media) return;
  stopDemo();
  const run = demoRun, m = media, c = $('#demoView'), g = c.getContext('2d');
  const [w, h] = size(), k = Math.min(1, 360 / Math.min(w, h));
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.hidden = false;
  if (!isVideo()) return g.drawImage(m, 0, 0, c.width, c.height);
  m.currentTime = 0;
  m.play().catch(() => $('#msg').textContent = 'Press play on the video to see the preview.');
  const end = performance.now() + 5000;
  (function render() {
    if (run !== demoRun) return;
    g.drawImage(m, 0, 0, c.width, c.height);
    if (performance.now() < end && !m.ended) requestAnimationFrame(render);
    else m.pause();
  })();
};

/* Export: processing layer, then thanks layer */
let result, cancel = () => {};
function openJob() {
  busy = true;
  result = null;
  stopDemo();
  document.body.classList.add('busy');
  $('#job').hidden = $('#doing').hidden = false;
  $('#done').hidden = $('#cancel').hidden = true;
  $('#jobMsg').textContent = 'Keep this tab open.';
  progress(0);
}
function closeJob() {
  busy = false;
  document.body.classList.remove('busy');
  $('#job').hidden = true;
}
function progress(p) {
  $('#work').value = p;
  $('#jobPct').textContent = Math.floor(p * 100) + '%';
}
function download() {
  const a = document.createElement('a');
  a.href = result.url;
  a.download = result.name;
  a.click();
}
function finish(blob, ext) {
  if (result) URL.revokeObjectURL(result.url);
  result = { url: URL.createObjectURL(blob), name: `${CONFIG.fileName}.${ext}` };
  progress(1);
  download();
  count('used', true, '.u');
  $('#doing').hidden = true;
  $('#done').hidden = false;
  lock($('#done'), closeJob);
}
function fail(text) {
  $('#jobMsg').textContent = text;
  $('#cancel').textContent = 'Back';
  $('#cancel').hidden = false;
  cancel = closeJob;
}
$('#again').onclick = download;
$('#cancel').onclick = () => cancel();

function canvasFor() {
  const c = document.createElement('canvas');
  [, , c.width, c.height] = size();
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  return [c, g];
}
function photo() {
  openJob();
  const [c, g] = canvasFor();
  g.drawImage(media, 0, 0, c.width, c.height);
  const jpg = /jpe?g$/i.test(file.type);
  c.toBlob(b => b ? finish(b, jpg ? 'jpg' : 'png') : fail('Too large for this device. Pick a lower quality.'),
    jpg ? 'image/jpeg' : 'image/png', 0.95);
}
async function video() {
  const v = media;
  let ac, frame, rec, stop = false;
  openJob();
  v.pause();
  cancel = () => { stop = true; rec && rec.state !== 'inactive' ? rec.stop() : null; closeJob(); };
  $('#cancel').textContent = 'Cancel';
  $('#cancel').hidden = false;
  const next = fn => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(fn) : requestAnimationFrame(fn);
  try {
    const [c, g] = canvasFor();
    const stream = c.captureStream(); // a frame is recorded only when we draw one
    ac = new AudioContext();
    const out = ac.createMediaStreamDestination();
    ac.createMediaElementSource(v).connect(out);
    out.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const mimeType = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: Math.min(c.width * c.height * fps * 0.1, PHONE ? 20e6 : 40e6) });
    const parts = [];
    rec.ondataavailable = e => parts.push(e.data);
    const stopped = new Promise((done, error) => { rec.onstop = done; rec.onerror = error; });
    v.currentTime = 0;
    await ac.resume();
    await v.play();
    if (stop) throw 0;
    rec.start(1000);
    let last = -1;
    const render = () => {
      if (v.currentTime - last >= 0.9 / fps) {
        last = v.currentTime;
        g.drawImage(v, 0, 0, c.width, c.height);
        progress(Math.min(v.currentTime / v.duration, 0.99));
      }
      frame = next(render);
    };
    render();
    v.onended = () => rec.state !== 'inactive' && rec.stop();
    await stopped;
    const blob = new Blob(parts, { type: mimeType });
    if (!stop) blob.size ? finish(blob, mimeType.includes('mp4') ? 'mp4' : 'webm') : fail('No video was made. Pick a lower quality.');
  } catch {
    if (!stop) fail('This phone could not process that setting. Pick a lower one.');
  }
  if (v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(frame); else cancelAnimationFrame(frame);
  v.pause();
  ac && ac.close();
  // a video element can only be connected to audio once, so reload it
  const fresh = v.cloneNode();
  fresh.onloadedmetadata = () => { if (v === media) media = fresh; };
  v.replaceWith(fresh);
}
$('#go').onclick = () => !busy && media && (isVideo() ? video() : photo());
