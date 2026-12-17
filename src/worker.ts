import { start, type SceneHandle } from './scene';
import { parseMood, type MoodName } from './moods';

type Init = {
  type: 'init';
  canvas: OffscreenCanvas;
  width: number;
  height: number;
  dpr: number;
  reduced: boolean;
  small: boolean;
  mood: string | null;
  pinned: boolean;
};

type Input =
  | { type: 'resize'; width: number; height: number; dpr: number }
  | { type: 'pointer'; phase: 'down' | 'move' | 'up' | 'cancel'; id: number; x: number; y: number }
  | { type: 'visible'; value: boolean }
  | { type: 'onscreen'; value: boolean }
  | { type: 'reduced'; value: boolean }
  | { type: 'mood'; name: MoodName }
  | { type: 'nav'; id: 'about' | 'projects' };

const pending: Input[] = [];
let handle: SceneHandle | null = null;

function apply(msg: Input) {
  if (!handle) {
    pending.push(msg);
    return;
  }
  if (msg.type === 'resize') handle.resize(msg.width, msg.height, msg.dpr);
  else if (msg.type === 'pointer') handle.pointer(msg.phase, msg.id, msg.x, msg.y);
  else if (msg.type === 'visible') handle.setVisible(msg.value);
  else if (msg.type === 'onscreen') handle.setOnScreen(msg.value);
  else if (msg.type === 'reduced') handle.setReduced(msg.value);
  else if (msg.type === 'nav') handle.noteNav(msg.id);
  else handle.setMood(msg.name);
}

self.onmessage = (event: MessageEvent<Init | Input>) => {
  const msg = event.data;
  if (msg.type === 'init') {
    void start({
      canvas: msg.canvas,
      width: msg.width,
      height: msg.height,
      dpr: msg.dpr,
      reduced: msg.reduced,
      small: msg.small,
      mood: parseMood(msg.mood),
      pinned: msg.pinned,
      onReady: () => self.postMessage({ type: 'ready' }),
      onFail: () => self.postMessage({ type: 'fail' }),
      onHover: (id, label) => self.postMessage({ type: 'hover', id, label }),
      onSelect: (id) => self.postMessage({ type: 'select', id }),
      onMood: (name) => self.postMessage({ type: 'mood', name }),
    })
      .then((next) => {
        handle = next;
        const queued = pending.splice(0);
        for (const item of queued) apply(item);
      })
      .catch(() => self.postMessage({ type: 'fail' }));
    return;
  }
  apply(msg);
};
