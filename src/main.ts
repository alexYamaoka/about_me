import { playSheltieBark } from './bark';
import { playKonbiniChime } from './chime';
import { mountDrawer } from './drawer';
import { MOOD_LABEL, nextMood, parseMood, type MoodName } from './moods';

// The CSS minifier keeps only the prefixed filter, which current Chrome ignores.
const hintBlur = document.createElement('style');
hintBlur.textContent = '.hint{backdrop-filter:blur(8px) saturate(1.15)}';
document.head.appendChild(hintBlur);

const queued: object[] = [];
let workerPost: ((msg: object) => void) | null = null;

function postWorker(msg: object) {
  if (workerPost) workerPost(msg);
  else queued.push(msg);
}

const drawer = mountDrawer(
  (panel) => {
    postWorker({ type: 'nav', id: panel });
  },
  (open) => {
    postWorker({ type: 'drawer', open });
  },
);

const canvas = document.querySelector<HTMLCanvasElement>('#view');
const moodButton = document.querySelector<HTMLButtonElement>('#mood');
const moodNameText = document.getElementById('mood-name');
const moodLeftText = document.getElementById('mood-left');

function supportsWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function showStatic() {
  document.body.classList.add('no-webgl');
  document.body.classList.remove('is-ready');
  const fallback = document.getElementById('fallback');
  if (fallback) {
    fallback.hidden = false;
    fallback.setAttribute('aria-hidden', 'false');
    fallback.setAttribute('role', 'img');
    fallback.setAttribute('aria-label', 'A still desk, a monitor, and a window over a city.');
  }
  const fine = document.getElementById('hint-fine');
  const coarse = document.getElementById('hint-coarse');
  if (fine) {
    fine.hidden = false;
    fine.textContent = 'This browser cannot start the interactive desk.';
  }
  if (coarse) coarse.hidden = true;
  if (canvas) canvas.setAttribute('aria-hidden', 'true');
  if (moodButton) moodButton.hidden = true;
}

function markReady() {
  document.body.classList.add('is-ready');
  if (canvas) canvas.removeAttribute('aria-hidden');
  document.querySelectorAll<HTMLElement>('.hint-fly').forEach((el) => {
    el.hidden = false;
  });
  if (moodButton) moodButton.hidden = false;
  const fallback = document.getElementById('fallback');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fallback) return;
  if (reduced) fallback.hidden = true;
  else window.setTimeout(() => {
    fallback.hidden = true;
  }, 700);
}

function onSelect(id: string) {
  if (id === 'konbini') playKonbiniChime();
  else if (id === 'sheltie') playSheltieBark();
  else if (id === 'ryota') drawer.open('about');
  else if (id === 'monitor' || id === 'laptop') drawer.open('projects');
}

const label = document.getElementById('landmark');
const labelText = document.getElementById('landmark-text');
const soundIcon = document.getElementById('landmark-sound');
const powerIcon = document.getElementById('landmark-power');
let pointX = 0;
let pointY = 0;
let mood: MoodName = 'rainy';

function placeLabel() {
  if (!label || label.hidden) return;
  label.style.left = `${pointX}px`;
  label.style.top = `${pointY}px`;
}

function showHover(id: string | null, text: string) {
  if (!label || !canvas) return;
  if (!id) {
    label.hidden = true;
    canvas.classList.remove('is-hot');
    return;
  }
  canvas.classList.add('is-hot');
  if (id === 'mug') {
    label.hidden = true;
    return;
  }
  if (labelText) labelText.textContent = text;
  // SVG elements do not reflect the HTML hidden property, so toggle the attribute.
  soundIcon?.toggleAttribute('hidden', id !== 'sheltie' && id !== 'konbini');
  powerIcon?.toggleAttribute('hidden', id !== 'lamp');
  label.hidden = false;
  placeLabel();
}

function paintMood(name: MoodName) {
  mood = name;
  if (!moodButton) return;
  if (moodNameText) moodNameText.textContent = MOOD_LABEL[name];
  moodButton.setAttribute('aria-label', `${MOOD_LABEL[name]} light. Activate to change the mood.`);
}

/** The countdown beside the mood name. It hides while one light is held. */
function paintMoodLeft(seconds: number | null) {
  if (!moodLeftText) return;
  moodLeftText.hidden = seconds === null;
  moodLeftText.textContent = seconds === null ? '' : `${seconds}s`;
}

function boot() {
  if (!canvas || !supportsWebGL() || typeof canvas.transferControlToOffscreen !== 'function') {
    showStatic();
    return;
  }
  let offscreen: OffscreenCanvas;
  try {
    offscreen = canvas.transferControlToOffscreen();
  } catch {
    showStatic();
    return;
  }

  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  let failed = false;
  const fail = () => {
    if (failed) return;
    failed = true;
    worker.terminate();
    showStatic();
  };
  worker.onerror = () => fail();
  worker.onmessage = (event: MessageEvent<{ type: string; id?: string | null; label?: string; name?: MoodName; seconds?: number | null }>) => {
    const data = event.data;
    if (data.type === 'ready') markReady();
    else if (data.type === 'fail') fail();
    else if (data.type === 'select' && data.id) onSelect(data.id);
    else if (data.type === 'hover') showHover(data.id ?? null, data.label ?? '');
    else if (data.type === 'mood' && data.name) paintMood(data.name);
    else if (data.type === 'moodLeft') paintMoodLeft(data.seconds ?? null);
  };

  const rectOf = () => canvas.getBoundingClientRect();
  const local = (clientX: number, clientY: number) => {
    pointX = clientX;
    pointY = clientY;
    placeLabel();
    const rect = rectOf();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };
  const post = (msg: object) => {
    if (!failed) worker.postMessage(msg);
  };
  workerPost = post;
  const waiting = queued.splice(0);
  for (const msg of waiting) post(msg);
  const sendSize = () => {
    const rect = rectOf();
    post({ type: 'resize', width: rect.width, height: rect.height, dpr: window.devicePixelRatio || 1 });
  };

  const asked = parseMood(new URLSearchParams(location.search).get('mood'));
  if (asked) paintMood(asked);
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const rect = rectOf();
  worker.postMessage(
    {
      type: 'init',
      canvas: offscreen,
      width: rect.width,
      height: rect.height,
      dpr: window.devicePixelRatio || 1,
      reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      small: Math.min(rect.width, rect.height) < 720 || (memory !== undefined && memory <= 2),
      mood: asked,
      pinned: asked !== null,
      probe: new URLSearchParams(location.search).has('probe'),
    },
    [offscreen],
  );

  canvas.addEventListener('pointerdown', (event) => {
    const p = local(event.clientX, event.clientY);
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      /* capture can fail on a detached pointer */
    }
    post({ type: 'pointer', phase: 'down', id: event.pointerId, x: p.x, y: p.y });
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = local(event.clientX, event.clientY);
    post({ type: 'pointer', phase: 'move', id: event.pointerId, x: p.x, y: p.y });
  });
  const endPointer = (event: PointerEvent) => {
    const p = local(event.clientX, event.clientY);
    post({
      type: 'pointer',
      phase: event.type === 'pointercancel' ? 'cancel' : 'up',
      id: event.pointerId,
      x: p.x,
      y: p.y,
    });
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  moodButton?.addEventListener('click', () => {
    const name = nextMood(mood);
    paintMood(name);
    post({ type: 'mood', name });
  });

  window.addEventListener('resize', sendSize);
  document.addEventListener('visibilitychange', () => {
    post({ type: 'visible', value: !document.hidden });
  });
  const io = new IntersectionObserver((entries) => {
    post({ type: 'onscreen', value: entries.some((entry) => entry.isIntersecting) });
  });
  io.observe(canvas);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  motion.addEventListener('change', () => post({ type: 'reduced', value: motion.matches }));
}

function afterFirstPaint(run: () => void) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const idle = window.requestIdleCallback;
      if (idle) idle(() => run(), { timeout: 1200 });
      else window.setTimeout(run, 1);
    });
  });
}

afterFirstPaint(boot);
