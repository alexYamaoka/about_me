import { CanvasTexture, ClampToEdgeWrapping, LinearFilter, SRGBColorSpace, type Texture } from 'three';

type Kind = 'k' | 's' | 'f' | 'n' | 'c' | 't' | 'p';
type Tok = { s: string; k: Kind };
type Level = 'INFO' | 'OK' | 'WARN';
type Line = { t: number; level: Level; msg: string };
export type DeskId = 'monitor' | 'laptop' | 'mug' | 'konbini' | 'tower' | 'sheltie';

const INK: Record<Kind, string> = {
  k: '#7fd4ea',
  s: '#f0b56a',
  f: '#d7b0ff',
  n: '#f0a070',
  c: '#c5ceda',
  t: '#8ed0b0',
  p: '#e7eef8',
};

const LEVEL_INK: Record<Level, string> = {
  INFO: '#7fd4ea',
  OK: '#8ed0b0',
  WARN: '#f0b56a',
};

const CODE: Tok[][] = [
  [{ s: 'type ', k: 'k' }, { s: 'Route', k: 't' }, { s: ' = ', k: 'p' }, { s: '"home"', k: 's' }, { s: ' | ', k: 'p' }, { s: '"work"', k: 's' }, { s: ';', k: 'p' }],
  [],
  [{ s: 'export ', k: 'k' }, { s: 'function ', k: 'k' }, { s: 'greet', k: 'f' }, { s: '(name: ', k: 'p' }, { s: 'string', k: 't' }, { s: ') {', k: 'p' }],
  [{ s: '  return ', k: 'k' }, { s: '`Hello, ${name}`', k: 's' }, { s: ';', k: 'p' }],
  [{ s: '}', k: 'p' }],
  [],
  [{ s: 'export ', k: 'k' }, { s: 'function ', k: 'k' }, { s: 'page', k: 'f' }, { s: '(route: ', k: 'p' }, { s: 'Route', k: 't' }, { s: ') {', k: 'p' }],
  [{ s: '  const ', k: 'k' }, { s: 'who', k: 'p' }, { s: ' = ', k: 'p' }, { s: 'greet', k: 'f' }, { s: '(', k: 'p' }, { s: '"Ryota Yamaoka"', k: 's' }, { s: ');', k: 'p' }],
  [{ s: '  if ', k: 'k' }, { s: '(route === ', k: 'p' }, { s: '"home"', k: 's' }, { s: ')', k: 'p' }, { s: ' {', k: 'p' }],
  [{ s: '    return ', k: 'k' }, { s: 'hero', k: 'f' }, { s: '(who, ', k: 'p' }, { s: '"Software Engineer"', k: 's' }, { s: ');', k: 'p' }],
  [{ s: '  }', k: 'p' }],
  [{ s: '  return ', k: 'k' }, { s: 'work', k: 'f' }, { s: '();', k: 'p' }],
  [{ s: '}', k: 'p' }],
];

const ENGINE: Tok[][] = [
  [{ s: 'type ', k: 'k' }, { s: 'Mood', k: 't' }, { s: ' = ', k: 'p' }, { s: '"sunny"', k: 's' }, { s: ' | ', k: 'p' }, { s: '"rainy"', k: 's' }, { s: ';', k: 'p' }],
  [{ s: 'export ', k: 'k' }, { s: 'function ', k: 'k' }, { s: 'grade', k: 'f' }, { s: '(', k: 'p' }],
  [{ s: '  rgb: ', k: 'p' }, { s: 'Vec3', k: 't' }, { s: ',', k: 'p' }],
  [{ s: '  mood: ', k: 'p' }, { s: 'Mood', k: 't' }, { s: ',', k: 'p' }],
  [{ s: ') {', k: 'p' }],
  [{ s: '  const ', k: 'k' }, { s: 'lift', k: 'p' }, { s: ' = ', k: 'p' }, { s: '0.16', k: 'n' }, { s: ';', k: 'p' }],
  [{ s: '  const ', k: 'k' }, { s: 'warm', k: 'p' }, { s: ' = rgb[', k: 'p' }, { s: '0', k: 'n' }, { s: '] - rgb[', k: 'p' }, { s: '2', k: 'n' }, { s: '];', k: 'p' }],
  [{ s: '  return ', k: 'k' }, { s: '[', k: 'p' }],
  [{ s: '    rgb[', k: 'p' }, { s: '0', k: 'n' }, { s: '] * ', k: 'p' }, { s: '1.42', k: 'n' }, { s: ' + lift,', k: 'p' }],
  [{ s: '    rgb[', k: 'p' }, { s: '1', k: 'n' }, { s: '] * ', k: 'p' }, { s: '1.28', k: 'n' }, { s: ' + warm,', k: 'p' }],
  [{ s: '    rgb[', k: 'p' }, { s: '2', k: 'n' }, { s: '] * ', k: 'p' }, { s: '1.05', k: 'n' }, { s: ',', k: 'p' }],
  [{ s: '  ];', k: 'p' }],
  [{ s: '}', k: 'p' }],
  [{ s: 'const ', k: 'k' }, { s: 'screen', k: 'p' }, { s: ' = ', k: 'p' }, { s: 'place', k: 'f' }, { s: '(', k: 'p' }],
  [{ s: '  ', k: 'p' }, { s: '0.19', k: 'n' }, { s: ', ', k: 'p' }, { s: '0.66', k: 'n' }, { s: ',', k: 'p' }],
  [{ s: ');', k: 'p' }],
];

const EVENTS: { level: Level; msg: string }[] = [
  { level: 'INFO', msg: 'GET /health 200 4ms' },
  { level: 'OK', msg: 'rpc.sync ok 12ms' },
  { level: 'INFO', msg: 'cache.hit session' },
  { level: 'INFO', msg: 'worker.tick 16ms' },
  { level: 'OK', msg: 'build.ok desk 0.4s' },
  { level: 'INFO', msg: 'ws.heartbeat' },
  { level: 'OK', msg: 'deploy.ready edge' },
  { level: 'INFO', msg: 'GET /desk 200 6ms' },
  { level: 'WARN', msg: 'cache.miss route' },
  { level: 'INFO', msg: 'worker.tick 9ms' },
  { level: 'OK', msg: 'rpc.sync shard 2' },
  { level: 'INFO', msg: 'GET /app 200 2ms' },
  { level: 'INFO', msg: 'queue.drain 3' },
  { level: 'OK', msg: 'db.ping 1ms' },
  { level: 'WARN', msg: 'slow tick 180ms' },
  { level: 'INFO', msg: 'ws.heartbeat' },
];

const GAPS = [0.48, 0.62, 0.4, 0.56, 0.7, 0.45];

export type Screens = {
  monitor: Texture;
  laptop: Texture;
  tick: (time: number, still: boolean) => void;
  focus: (id: DeskId) => void;
  select: (id: DeskId) => void;
  mood: (name: string) => void;
  lamp: (on: boolean) => void;
  nav: (which: 'about' | 'projects') => void;
};

function texOf(canvas: OffscreenCanvas): Texture {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function lineText(row: Tok[]): string {
  return row.map((tok) => tok.s).join('');
}

function clock(seconds: number): string {
  const ms = Math.max(0, Math.floor(seconds * 1000));
  const milli = ms % 1000;
  const total = Math.floor(ms / 1000);
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600) % 24;
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(milli, 3)}`;
}

export function createScreens(small: boolean): Screens {
  const mw = small ? 520 : 640;
  const mh = small ? 228 : 276;
  const fontPx = 13;
  const lineH = 15;
  // Glass is taller than the old canvas, so a wide buffer squashed every glyph.
  // 1.198 is the unclipped bezel: top edge over left edge.
  const lh = 4 + ENGINE.length * lineH + 4;
  const lw = Math.round(lh * 1.198);
  const monitorCanvas = new OffscreenCanvas(mw, mh);
  const laptopCanvas = new OffscreenCanvas(lw, lh);
  const mctx = monitorCanvas.getContext('2d');
  const lctx = laptopCanvas.getContext('2d');
  if (!mctx || !lctx) throw new Error('screen');
  const monitor = texOf(monitorCanvas);
  const laptop = texOf(laptopCanvas);

  const origin = 9 * 3600 + 41 * 60 + 8;
  const lines: Line[] = [];
  for (let i = 0; i < 14; i++) {
    const ev = EVENTS[i % EVENTS.length]!;
    lines.push({ t: -(14 - i) * 0.52, level: ev.level, msg: ev.msg });
  }
  let cursor = 0;
  let nextAt = 0.46;
  let now = 0;
  let dirty = false;
  let paintedStill = false;
  let lastBlink = -1;
  let lastLap = -1;
  let lastLapBlink = -1;

  const pushLine = (level: Level, msg: string, t: number) => {
    lines.push({ t, level, msg });
    if (lines.length > 48) lines.shift();
    dirty = true;
    paintedStill = false;
  };

  const paintMonitor = (time: number, still: boolean) => {
    const ctx = mctx;
    const w = mw;
    const h = mh;
    const split = Math.floor(w * 0.36);
    ctx.fillStyle = '#3a4454';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#465066';
    ctx.fillRect(0, 0, w, 24);
    ctx.fillStyle = '#4c566c';
    ctx.fillRect(8, 4, 72, 16);
    ctx.fillStyle = '#d5e6f2';
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textBaseline = 'top';
    ctx.fillText('desk.ts', 16, 6);
    ctx.fillStyle = '#3a4456';
    ctx.fillRect(split, 4, w - split - 8, 16);
    ctx.fillStyle = '#9dceb8';
    ctx.fillText('api.log', split + 8, 6);
    ctx.fillStyle = '#556078';
    ctx.fillRect(split, 24, 2, h - 24);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 24, split, h - 24);
    ctx.clip();
    ctx.fillStyle = '#323c4c';
    ctx.fillRect(0, 24, 36, h - 24);
    const lineH = 15;
    const visible = Math.max(1, Math.floor((h - 32) / lineH));
    const active = still ? 10 : Math.min(CODE.length - 1, 8 + Math.floor(time / 2.4));
    const remain = still ? 99 : Math.floor((time % 2.4) * 10);
    const scroll = still ? 0 : Math.max(0, Math.min(CODE.length - visible, active - visible + 2));
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    for (let i = 0; i < visible; i++) {
      const idx = scroll + i;
      const row = CODE[idx];
      if (!row) continue;
      const y = 30 + i * lineH;
      if (idx === active) {
        ctx.fillStyle = '#465066';
        ctx.fillRect(36, y - 1, split - 36, lineH);
      }
      ctx.fillStyle = '#c4b8b4';
      ctx.fillText(String(idx + 1).padStart(2, ' '), 6, y);
      let x = 42;
      const full = lineText(row);
      const show = idx < active ? full.length : idx === active ? Math.min(full.length, remain) : 0;
      let left = show;
      for (const tok of row) {
        if (left <= 0) break;
        const slice = tok.s.slice(0, left);
        left -= slice.length;
        ctx.fillStyle = INK[tok.k];
        ctx.fillText(slice, x, y);
        x += ctx.measureText(slice).width;
      }
      if (idx === active && (!still ? Math.floor(time * 2) % 2 === 0 : true)) {
        ctx.fillStyle = '#d7f4ff';
        ctx.fillRect(x + 1, y, 7, 12);
      }
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(split + 2, 24, w - split - 2, h - 24);
    ctx.clip();
    ctx.fillStyle = '#323a4a';
    ctx.fillRect(split + 2, 24, w - split - 2, h - 24);
    const logH = 14;
    const logRows = Math.max(1, Math.floor((h - 32) / logH));
    const shown = lines.slice(-logRows);
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    for (let i = 0; i < shown.length; i++) {
      const row = shown[i]!;
      const y = 30 + i * logH;
      let x = split + 10;
      ctx.fillStyle = '#8ea0b4';
      const stamp = clock(origin + row.t);
      ctx.fillText(stamp, x, y);
      x += ctx.measureText(stamp).width + 6;
      ctx.fillStyle = LEVEL_INK[row.level];
      const tag = row.level.padEnd(4, ' ');
      ctx.fillText(tag, x, y);
      x += ctx.measureText(tag).width + 4;
      ctx.fillStyle = '#e7eef8';
      ctx.fillText(row.msg, x, y);
      if (i === shown.length - 1 && (!still ? Math.floor(time * 2) % 2 === 0 : true)) {
        const cw = ctx.measureText(row.msg).width;
        ctx.fillStyle = '#d7f4ff';
        ctx.fillRect(x + cw + 3, y, 7, 12);
      }
    }
    ctx.restore();
  };

  const paintLaptop = (time: number, still: boolean) => {
    const ctx = lctx;
    ctx.fillStyle = '#3a4454';
    ctx.fillRect(0, 0, lw, lh);
    ctx.font = `${fontPx}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textBaseline = 'top';
    const gutter = 36;
    const lengths = ENGINE.map((row) => lineText(row).length);
    const total = lengths.reduce((sum, len) => sum + len, 0);
    let reveal = total;
    if (!still) {
      const t = time % 16;
      reveal = t < 5 ? total : Math.min(total, Math.floor(((t - 5) / 11) * total));
    }
    let consumed = 0;
    let cursorX = gutter;
    let cursorY = 4;
    for (let i = 0; i < ENGINE.length; i++) {
      const y = 4 + i * lineH;
      const row = ENGINE[i]!;
      const full = lengths[i]!;
      const show = Math.max(0, Math.min(full, reveal - consumed));
      ctx.fillStyle = '#c4b8b4';
      ctx.fillText(String(i + 1).padStart(2, ' '), 8, y);
      let x = gutter;
      let remain = show;
      for (const tok of row) {
        if (remain <= 0) break;
        const slice = tok.s.slice(0, remain);
        remain -= slice.length;
        ctx.fillStyle = INK[tok.k];
        ctx.fillText(slice, x, y);
        x += ctx.measureText(slice).width;
      }
      cursorX = x;
      cursorY = y + 1;
      consumed += full;
      if (consumed >= reveal) break;
    }
    if (still || Math.floor(time * 2) % 2 === 0) {
      ctx.fillStyle = '#d7f4ff';
      ctx.fillRect(cursorX + 1, cursorY, Math.max(6, Math.round(fontPx * 0.5)), fontPx - 1);
    }
  };

  const paint = (time: number, still: boolean, which: 'both' | 'monitor' | 'laptop') => {
    if (which !== 'laptop') {
      paintMonitor(time, still);
      monitor.needsUpdate = true;
    }
    if (which !== 'monitor') {
      paintLaptop(time, still);
      laptop.needsUpdate = true;
    }
  };

  paint(0, true, 'both');

  return {
    monitor,
    laptop,
    tick(time, still) {
      now = time;
      if (still) {
        if (!paintedStill) {
          paint(time, true, 'both');
          paintedStill = true;
          dirty = false;
        }
        return;
      }
      paintedStill = false;
      let arrived = false;
      while (time >= nextAt && arrived === false) {
        const ev = EVENTS[cursor % EVENTS.length]!;
        cursor += 1;
        pushLine(ev.level, ev.msg, time);
        nextAt = time + GAPS[cursor % GAPS.length]!;
        arrived = true;
      }
      const blink = Math.floor(time * 2);
      const blinkChanged = blink !== lastBlink;
      const lapStep = Math.floor(time * 12);
      const lapBlink = Math.floor(time * 2);
      const lapChanged = lapStep !== lastLap || lapBlink !== lastLapBlink;
      if (!arrived && !dirty && !blinkChanged && !lapChanged) return;
      lastBlink = blink;
      lastLap = lapStep;
      lastLapBlink = lapBlink;
      if (arrived || dirty || blinkChanged) paint(time, false, 'monitor');
      if (lapChanged) paint(time, false, 'laptop');
      dirty = false;
    },
    focus(id) {
      pushLine('INFO', `[desk] focus -> ${id}`, now);
    },
    select(id) {
      if (id === 'sheltie') pushLine('OK', '[desk] pet sheltie 200 1ms', now);
      else pushLine('OK', `[desk] select -> ${id}`, now);
    },
    mood(name) {
      pushLine('OK', `[sky] mood -> ${name} (200 2ms)`, now);
    },
    lamp(on) {
      pushLine('OK', `[lamp] ${on ? 'on' : 'off'}`, now);
    },
    nav(which) {
      const label = which === 'about' ? 'about me' : which;
      pushLine('OK', `[nav] open -> ${label}`, now);
    },
  };
}
