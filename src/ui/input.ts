import type { App } from './app';
/** Keyboard, mouse and touch. Nothing here knows any game rules. */
export function bindInput(a: App, canvas: HTMLCanvasElement, stick: HTMLElement): void {
  const keys = new Set<string>(), W = a.world, typing = () => { const e = document.activeElement; return !!e && /INPUT|SELECT|TEXTAREA/.test(e.tagName); };
  const sync = () => { const k = (...c: string[]) => c.some(x => keys.has(x)) ? 1 : 0; W.input.x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); W.input.y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'); W.input.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || a.running; };
  const clear = () => { keys.clear(); sync(); };
  addEventListener('keydown', e => {
    a.sound.start(); if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.code === 'Escape') { e.preventDefault(); a.escape(); return; } if (a.voting || W.filming) { if (['Space', 'Enter'].includes(e.code)) { e.preventDefault(); a.skip(); } return; } if (!a.playing()) return; if (typing()) return; const btn = document.activeElement instanceof HTMLButtonElement;
    switch (e.code) { case 'Tab': if (!e.shiftKey) { e.preventDefault(); a.open('desk'); } return; case 'KeyM': a.show('map'); return; case 'KeyE': e.preventDefault(); W.interact(); return; case 'Enter': if (!btn) { e.preventDefault(); W.interact(); } return; case 'KeyF': a.ride(); return; case 'KeyQ': W.turn(-26, 0); return; case 'KeyR': W.turn(26, 0); return; }
    if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) { if (e.code.startsWith('Arrow')) e.preventDefault(); keys.add(e.code); sync(); }
  });
  addEventListener('keyup', e => { keys.delete(e.code); sync(); }); addEventListener('blur', clear); a.onPause = () => { clear(); knob(0, 0); };
  // camera: drag anywhere on the world; two fingers zoom
  const pts = new Map<number, { x: number; y: number }>(); let gap = 0, press = { x: 0, y: 0, t: 0, far: true };
  canvas.addEventListener('pointerdown', e => { a.sound.start(); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); if (a.voting || W.filming) { a.skip(); return; } press = { x: e.clientX, y: e.clientY, t: e.timeStamp, far: pts.size > 0 || e.button > 0 }; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer may already be gone */ } gap = 0; });
  canvas.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) press.far = true; if (pts.size === 1) W.turn((e.clientX - p.x) * (e.pointerType === 'touch' ? 1.5 : 1), (e.clientY - p.y) * (a.settings.invert ? -1 : 1)); p.x = e.clientX; p.y = e.clientY; if (pts.size === 2) { const [m, n] = [...pts.values()], g = Math.hypot(m!.x - n!.x, m!.y - n!.y); if (gap) W.zoom((gap - g) * .03); gap = g; } });
  for (const t of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(t, e => { const was = pts.delete(e.pointerId); gap = 0; if (was && t === 'pointerup' && !press.far && e.timeStamp - press.t < 400 && a.playing()) W.tapAt(e.clientX, e.clientY); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); W.zoom(e.deltaY * .012); }, { passive: false }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  // the stick
  const nub = stick.querySelector('i')!; let sid = -1; const knob = (x: number, y: number) => { nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  const at = (e: PointerEvent) => { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .14) x = y = 0; W.input.x = x; W.input.y = y; W.input.run = a.running || l > 1.35; knob(x, y); };
  stick.addEventListener('pointerdown', e => { e.preventDefault(); a.sound.start(); sid = e.pointerId; stick.setPointerCapture(sid); at(e); }); stick.addEventListener('pointermove', e => { if (e.pointerId === sid) at(e); }); for (const t of ['pointerup', 'pointercancel'] as const) stick.addEventListener(t, e => { if (e.pointerId !== sid) return; sid = -1; W.input.x = W.input.y = 0; W.input.run = a.running; knob(0, 0); });
}
