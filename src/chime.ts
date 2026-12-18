// Separate file (never inlined). The URL is only a string until the first konbini click.
import chimeUrl from './assets/konbini-chime.mp3?url&no-inline';

const VOLUME = 0.49; // 70% of the previous 0.7

let clip: HTMLAudioElement | null = null;

export function playKonbiniChime(): void {
  if (!clip) {
    // preload none, then src, so the file is fetched by play() and not by constructing the element.
    clip = new Audio();
    clip.preload = 'none';
    clip.volume = VOLUME;
    clip.src = chimeUrl;
  }
  // One element, restarted from the top, so a repeat click cannot stack clips.
  clip.pause();
  try {
    clip.currentTime = 0;
  } catch {
    // No metadata yet. The first play() already starts at 0.
  }
  void clip.play().catch(() => {
    // NotAllowedError outside a gesture, or AbortError when a newer click restarts the clip.
  });
}
