import { about, projects, type ContentLink, type PanelId } from './content';

const PANELS: PanelId[] = ['about', 'projects'];

function isPanel(value: string): value is PanelId {
  return value === 'about' || value === 'projects';
}

function panelFromHash(hash: string): PanelId | null {
  const name = hash.replace(/^#/, '');
  return isPanel(name) ? name : null;
}

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function addLink(parent: HTMLElement, link: ContentLink) {
  const a = el('a');
  a.href = link.href;
  a.textContent = link.label;
  if (link.href.startsWith('http')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  parent.append(a);
}

function fillAbout(panel: HTMLElement) {
  const note = el('p', 'drawer-note');
  note.textContent = about.note;
  panel.append(note);
  for (const block of about.paragraphs) {
    const p = el('p');
    if (typeof block === 'string') {
      p.textContent = block;
      panel.append(p);
      continue;
    }
    p.textContent = block.intro;
    const list = el('ul', 'about-list');
    for (const entry of block.list) {
      const li = el('li');
      const label = el('strong');
      label.textContent = `${entry.label}: `;
      li.append(label, entry.text);
      list.append(li);
    }
    panel.append(p, list);
  }
  const interestsLabel = el('h3');
  interestsLabel.textContent = about.interestsLabel;
  const interests = el('ul', 'pills');
  for (const name of about.interests) {
    const li = el('li');
    li.textContent = name;
    interests.append(li);
  }
  panel.append(interestsLabel, interests);
  const stackLabel = el('h3');
  stackLabel.textContent = about.stackLabel;
  const pills = el('dl', 'stack');
  for (const group of about.stack) {
    const term = el('dt');
    term.textContent = group.label;
    const detail = el('dd');
    const list = el('ul', 'pills');
    for (const name of group.items) {
      const item = el('li');
      item.textContent = name;
      list.append(item);
    }
    detail.append(list);
    pills.append(term, detail);
  }
  const dog = el('section', 'dog');
  const photo = el('img', 'dog-photo');
  // lazy, sizes and srcset before src, so the browser fetches only the one size it needs, on first view.
  photo.loading = 'lazy';
  photo.decoding = 'async';
  photo.alt = about.dog.alt;
  photo.width = about.dog.photoWidth;
  photo.height = about.dog.photoHeight;
  photo.sizes = about.dog.sizes;
  photo.srcset = about.dog.srcset;
  photo.src = about.dog.photo;
  const dogText = el('div', 'dog-text');
  const dogName = el('h3');
  dogName.textContent = about.dog.name;
  dogText.append(dogName);
  for (const line of about.dog.text) {
    const p = el('p');
    p.textContent = line;
    dogText.append(p);
  }
  dog.append(photo, dogText);
  const links = el('div', 'drawer-links');
  for (const link of about.links) addLink(links, link);
  panel.append(stackLabel, pills, dog, links);
}

/** Give the project screenshots their URLs (once), so they load only after Projects is shown. */
function loadShots(panel: HTMLElement) {
  for (const shot of panel.querySelectorAll<HTMLImageElement>('img[data-srcset]')) {
    shot.sizes = shot.dataset.sizes ?? '';
    shot.srcset = shot.dataset.srcset ?? '';
    shot.src = shot.dataset.src ?? '';
    delete shot.dataset.srcset;
  }
}

function fillProjects(panel: HTMLElement) {
  const note = el('p', 'drawer-note');
  note.textContent = projects.note;
  panel.append(note);
  for (const item of projects.items) {
    const card = el('article', 'project');
    const shot = el('img', 'project-shot');
    // Same lazy pattern as Alice's photo: only the one size the layout needs, on first view.
    shot.loading = 'lazy';
    shot.decoding = 'async';
    shot.alt = item.image.alt;
    shot.width = item.image.width;
    shot.height = item.image.height;
    // The Projects panel is display:none until shown, and Chrome fetches lazy images there
    // right away. So the URLs wait in data-* until the panel is first shown (loadShots).
    shot.dataset.sizes = '(max-width: 640px) calc(100vw - 3rem), 15rem';
    shot.dataset.srcset = `${item.image.src480} 480w, ${item.image.src800} 800w`;
    shot.dataset.src = item.image.src800;
    const text = el('div', 'project-text');
    const title = el('h3');
    title.textContent = item.title;
    const summary = el('p');
    summary.textContent = item.summary;
    const tags = el('ul', 'pills');
    for (const tag of item.tags) {
      const li = el('li');
      li.textContent = tag;
      tags.append(li);
    }
    const links = el('div', 'project-links');
    for (const link of item.links) addLink(links, link);
    if (item.linkNote) {
      const noteEl = el('span', 'project-link-note');
      noteEl.textContent = item.linkNote;
      links.append(noteEl);
    }
    text.append(title, summary, tags, links);
    card.append(shot, text);
    panel.append(card);
  }
}

const DESKTOP_DRAWER = '(min-width: 641px)';

/** Drag the left edge. Width is kept for the rest of the session, including tab changes. */
function mountResize(dialog: HTMLElement) {
  const handle = el('div', 'drawer-resize');
  handle.setAttribute('role', 'separator');
  handle.setAttribute('aria-orientation', 'vertical');
  handle.setAttribute('aria-label', 'Resize panel');
  handle.tabIndex = -1;
  dialog.prepend(handle);

  const desktop = window.matchMedia(DESKTOP_DRAWER);
  let chosen: number | null = null;
  let dragging = false;
  let startX = 0;
  let startW = 0;

  const limits = () => {
    const max = Math.round(window.innerWidth * 0.92);
    const min = Math.min(340, max);
    return { min, max };
  };

  const publish = (width: number) => {
    const { min, max } = limits();
    handle.setAttribute('aria-valuemin', String(min));
    handle.setAttribute('aria-valuemax', String(max));
    handle.setAttribute('aria-valuenow', String(width));
  };

  const apply = () => {
    if (!desktop.matches) {
      dialog.style.width = '';
      handle.setAttribute('aria-hidden', 'true');
      return;
    }
    handle.removeAttribute('aria-hidden');
    if (chosen == null) {
      dialog.style.width = '';
      publish(Math.round(dialog.getBoundingClientRect().width));
      return;
    }
    const { min, max } = limits();
    const width = Math.max(min, Math.min(max, chosen));
    chosen = width;
    dialog.style.width = `${width}px`;
    publish(width);
  };

  const endDrag = (event: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    dialog.classList.remove('is-resizing');
    document.body.classList.remove('is-drawer-resizing');
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
  };

  handle.addEventListener('pointerdown', (event) => {
    if (!desktop.matches || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    dragging = true;
    startX = event.clientX;
    startW = dialog.getBoundingClientRect().width;
    dialog.classList.add('is-resizing');
    document.body.classList.add('is-drawer-resizing');
    handle.setPointerCapture(event.pointerId);
  });

  handle.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const { min, max } = limits();
    const next = Math.round(Math.max(min, Math.min(max, startW + (startX - event.clientX))));
    chosen = next;
    dialog.style.width = `${next}px`;
    publish(next);
  });

  handle.addEventListener('pointerup', endDrag);
  handle.addEventListener('pointercancel', endDrag);
  desktop.addEventListener('change', apply);
  window.addEventListener('resize', apply);
}

export function mountDrawer(onOpen: (panel: PanelId) => void, onVisible?: (open: boolean) => void) {
  const scrim = document.getElementById('scrim');
  const dialog = document.getElementById('drawer');
  const aboutPanel = document.getElementById('panel-about');
  const projectsPanel = document.getElementById('panel-projects');
  const closeButton = document.querySelector<HTMLButtonElement>('.drawer-close');
  const tabs = PANELS.map((id) => document.getElementById(`tab-${id}`)).filter((node): node is HTMLButtonElement => node instanceof HTMLButtonElement);
  const triggers = [...document.querySelectorAll<HTMLButtonElement>('[data-open]')];
  if (!scrim || !dialog || !aboutPanel || !projectsPanel || !closeButton || tabs.length !== 2) {
    return { open(_panel: PanelId) {}, close() {}, panel: () => null as PanelId | null };
  }

  fillAbout(aboutPanel);
  fillProjects(projectsPanel);
  mountResize(dialog);

  let current: PanelId | null = null;
  let returnFocus: HTMLElement | null = null;
  let settling = false;
  let visible = false;
  const setVisible = (open: boolean) => {
    if (visible === open) return;
    visible = open;
    onVisible?.(open);
  };

  const background = () =>
    [document.getElementById('view'), document.getElementById('mood'), document.getElementById('hint-fine'), document.getElementById('hint-coarse')].filter(
      (node): node is HTMLElement => node instanceof HTMLElement,
    );

  const urlFor = (panel: PanelId | null) => {
    const path = `${location.pathname}${location.search}`;
    return panel ? `${path}#${panel}` : path;
  };

  const focusables = () =>
    [...dialog.querySelectorAll<HTMLElement>('button, a[href]')].filter((node) => node.tabIndex >= 0 && node.getClientRects().length > 0);

  const paintTabs = (panel: PanelId) => {
    for (const tab of tabs) {
      const on = tab.dataset.panel === panel;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    }
    aboutPanel.hidden = panel !== 'about';
    projectsPanel.hidden = panel !== 'projects';
    if (panel === 'projects') loadShots(projectsPanel);
    dialog.setAttribute('aria-labelledby', `tab-${panel}`);
    for (const trigger of triggers) {
      trigger.setAttribute('aria-expanded', trigger.dataset.open === panel && current === panel ? 'true' : 'false');
    }
  };

  const finishClose = () => {
    if (current !== null || scrim.classList.contains('is-open')) return;
    scrim.setAttribute('aria-hidden', 'true');
    dialog.setAttribute('aria-hidden', 'true');
    scrim.hidden = true;
    setVisible(false);
  };

  const show = (panel: PanelId, push: boolean) => {
    const changed = current !== panel;
    if (current === null) {
      returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      scrim.hidden = false;
      scrim.setAttribute('aria-hidden', 'false');
      dialog.setAttribute('aria-hidden', 'false');
      for (const node of background()) node.inert = true;
      if (reducedMotion()) scrim.classList.add('is-open');
      else requestAnimationFrame(() => scrim.classList.add('is-open'));
      setVisible(true);
    }
    current = panel;
    paintTabs(panel);
    if (push && location.hash !== `#${panel}`) history.pushState({ drawer: panel }, '', urlFor(panel));
    if (changed) onOpen(panel);
    const tab = tabs.find((node) => node.dataset.panel === panel);
    tab?.focus();
  };

  const hide = (push: boolean) => {
    if (current === null) return;
    current = null;
    scrim.classList.remove('is-open');
    for (const trigger of triggers) trigger.setAttribute('aria-expanded', 'false');
    for (const node of background()) node.inert = false;
    if (push && location.hash) history.pushState({ drawer: null }, '', urlFor(null));
    const back = returnFocus;
    returnFocus = null;
    if (back && document.contains(back) && back !== document.body) back.focus();
    if (reducedMotion()) finishClose();
    else {
      settling = true;
      const done = (event?: Event) => {
        if (event instanceof TransitionEvent && event.propertyName !== 'transform') return;
        if (!settling) return;
        settling = false;
        dialog.removeEventListener('transitionend', done);
        finishClose();
      };
      dialog.addEventListener('transitionend', done);
      window.setTimeout(done, 420);
    }
  };

  for (const trigger of triggers) {
    trigger.addEventListener('click', () => {
      const panel = trigger.dataset.open;
      if (isPanel(panel ?? '')) show(panel as PanelId, true);
    });
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      const panel = tab.dataset.panel;
      if (isPanel(panel ?? '')) show(panel as PanelId, true);
    });
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const index = tabs.indexOf(tab);
      const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next?.click();
    });
  }
  closeButton.addEventListener('click', () => hide(true));
  scrim.addEventListener('click', (event) => {
    if (event.target === scrim) hide(true);
  });
  document.addEventListener('keydown', (event) => {
    if (current === null) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      hide(true);
      return;
    }
    if (event.key !== 'Tab') return;
    const nodes = focusables();
    if (nodes.length === 0) return;
    const first = nodes[0]!;
    const last = nodes[nodes.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  window.addEventListener('popstate', () => {
    const panel = panelFromHash(location.hash);
    if (panel) show(panel, false);
    else hide(false);
  });

  const initial = panelFromHash(location.hash);
  if (initial) show(initial, false);

  return {
    open: (panel: PanelId) => show(panel, true),
    close: () => hide(true),
    panel: () => current,
  };
}
