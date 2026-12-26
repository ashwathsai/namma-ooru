/** Pictures and films made on the player's own device. Nothing is uploaded: the player saves the file or hands it to an app they choose. */
export const canvasOf = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
/** Draws one picture over another so that it fills the box, keeping its middle. */
export function cover(g: CanvasRenderingContext2D, src: HTMLCanvasElement, x: number, y: number, w: number, h: number): void { const k = Math.max(w / src.width, h / src.height), sw = w / k, sh = h / k; g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, x, y, w, h); }
const FAMILY = '"Anek Latin Variable", "Anek Tamil Variable", "Anek Devanagari Variable", system-ui, sans-serif';
export const font = (px: number, weight = 460, narrow = false): string => `${weight} ${narrow ? 'condensed ' : ''}${px}px ${FAMILY}`;
/** Makes sure every script is ready before anything is painted. */
export const fonts = async (): Promise<void> => { await Promise.race([Promise.all([['Anek Latin Variable', 'Ag'], ['Anek Tamil Variable', 'ஊர்'], ['Anek Devanagari Variable', 'गाँव']].flatMap(([f, t]) => [500, 700, 800].map(w => document.fonts.load(`${w} 40px "${f}"`, t).catch(() => [])))), new Promise(r => setTimeout(r, 3000))]); };
export function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = []; let line = ''; for (let w of text.split(/\s+/)) { while (g.measureText(w).width > width && [...w].length > 1) { let k = [...w].length - 1; while (k > 1 && g.measureText([...w].slice(0, k).join('')).width > width) k--; if (line) { out.push(line); line = ''; } out.push([...w].slice(0, k).join('')); w = [...w].slice(k).join(''); } const t = line ? `${line} ${w}` : w; if (line && g.measureText(t).width > width) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out;
}
export const blobOf = (c: HTMLCanvasElement): Promise<Blob | null> => new Promise(r => c.toBlob(r, 'image/png'));
export const canShare = (f: File): boolean => { try { return !!navigator.canShare?.({ files: [f] }); } catch { return false; } };
/** Opens the phone's own share sheet. Returns false when the player closed it or the browser said no. */
export const shareFile = async (f: File, text: string): Promise<boolean> => { try { await navigator.share({ files: [f], text }); return true; } catch { return false; } };
export function keepFile(f: File): void { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000); }
export const copyText = async (t: string): Promise<boolean> => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };

const KINDS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const filmKind = (): string => typeof MediaRecorder === 'undefined' || !('captureStream' in HTMLCanvasElement.prototype) ? '' : KINDS.find(k => MediaRecorder.isTypeSupported(k)) ?? '';
/** Records the 3D view with its captions and sound into one film file. */
export class Tape {
  canvas: HTMLCanvasElement; private g: CanvasRenderingContext2D; private rec: MediaRecorder; private parts: Blob[] = []; private kind = filmKind(); private t0 = performance.now(); paint: (g: CanvasRenderingContext2D, seconds: number) => void = () => {};
  constructor(public w: number, public h: number, sound: MediaStream | null) {
    [this.canvas, this.g] = canvasOf(w, h); const s = this.canvas.captureStream(30); for (const t of sound?.getAudioTracks() ?? []) s.addTrack(t); this.rec = new MediaRecorder(s, { mimeType: this.kind, videoBitsPerSecond: 3_200_000, audioBitsPerSecond: 96_000 }); this.rec.ondataavailable = e => { if (e.data.size) this.parts.push(e.data); }; this.rec.start(1000);
  }
  scene(paint: Tape['paint']): void { this.paint = paint; this.t0 = performance.now(); }
  frame(view: HTMLCanvasElement): void { if (this.rec.state !== 'recording') return; cover(this.g, view, 0, 0, this.w, this.h); this.paint(this.g, (performance.now() - this.t0) / 1000); }
  stop(name: string): Promise<File | null> { return new Promise(done => { const end = () => { for (const t of this.rec.stream.getVideoTracks()) t.stop(); const type = this.kind.split(';')[0]!; done(this.parts.length ? new File(this.parts, `${name}.${type.endsWith('mp4') ? 'mp4' : 'webm'}`, { type }) : null); }; if (this.rec.state === 'inactive') { end(); return; } this.rec.onstop = end; this.rec.stop(); }); }
}
/** Lets go of a picture or a film once nothing on the page can still be loading it. */
export const letGo = (url: string): void => { if (url) setTimeout(() => URL.revokeObjectURL(url), 8000); };
