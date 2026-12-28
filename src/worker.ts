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
  probe?: boolean;
};

type Input =
  | { type: 'resize'; width: number; height: number; dpr: number }
  | { type: 'pointer'; phase: 'down' | 'move' | 'up' | 'cancel'; id: number; x: number; y: number }
  | { type: 'visible'; value: boolean }
  | { type: 'onscreen'; value: boolean }
  | { type: 'reduced'; value: boolean }
  | { type: 'mood'; name: MoodName }
  | { type: 'nav'; id: 'about' | 'projects' }
  | { type: 'drawer'; open: boolean };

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
  else if (msg.type === 'drawer') handle.setDrawer(msg.open);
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
      onMoodLeft: (seconds) => self.postMessage({ type: 'moodLeft', seconds }),
    })
      .then((next) => {
        handle = next;
        if (msg.probe) {
          (self as unknown as { __spark?: () => ReturnType<SceneHandle['sampleSparks']> }).__spark = () => next.sampleSparks();
        }
        const queued = pending.splice(0);
        for (const item of queued) apply(item);
      })
      .catch(() => self.postMessage({ type: 'fail' }));
    return;
  }
  apply(msg);
};
