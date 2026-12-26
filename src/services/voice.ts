/** Speaking instead of typing, where the browser can do it. The browser itself turns sound into text, and some send the sound to their maker. The game never records or stores it. */
export const VOICE_NOTE = 'Your browser turns the sound into words, and some browsers send it to their maker to do that. This game never records it.';
interface Rec { lang: string; interimResults: boolean; maxAlternatives: number; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; start(): void; stop(): void; abort(): void }
const kind = (): (new () => Rec) | undefined => { const w = globalThis as unknown as Record<string, new () => Rec>; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };
export const canListen = (): boolean => !!kind();
const WHY: Record<string, string> = { 'not-allowed': 'The microphone is blocked for this page. Allow it in the browser, or type instead.', 'service-not-allowed': 'This browser does not allow voice here. Type instead.', 'no-speech': 'I heard nothing. Try again, closer to the phone.', network: 'Voice needs the internet in this browser. Type instead.', 'language-not-supported': 'This browser cannot hear that language yet. Type instead.' };
let live: Rec | null = null;
export const listening = (): boolean => !!live;
export function hush(): void { live?.stop(); }
/** Calls back with the words so far, then once more when the speaker stops. */
export function listen(lang: string, on: (text: string) => void, end: (problem: string) => void): void {
  const K = kind(); if (!K) { end('This browser has no voice input. Type instead.'); return; } live?.abort(); const r = new K(); let bad = ''; live = r; r.lang = lang; r.interimResults = true; r.maxAlternatives = 1;
  r.onresult = e => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i]![0]!.transcript; on(t.trim().slice(0, 200)); }; r.onerror = e => { if (e.error !== 'aborted') bad = WHY[e.error] ?? 'Voice did not work this time. Type instead.'; }; r.onend = () => { if (live === r) live = null; end(bad); };
  try { r.start(); } catch { live = null; end('Voice did not start. Type instead.'); }
}
/** Reads a line aloud, if the player asked for it and the device has a voice for the language. */
export function speak(text: string, lang: string): void { const S = globalThis.speechSynthesis; if (!S) return; S.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = lang; const v = S.getVoices().find(x => x.lang.replace('_', '-').startsWith(lang.slice(0, 2))); if (v) u.voice = v; u.rate = .98; S.speak(u); }
export const hasVoice = (lang: string): boolean => (globalThis.speechSynthesis?.getVoices() ?? []).some(v => v.lang.startsWith(lang.slice(0, 2)));
export const quiet = (): void => globalThis.speechSynthesis?.cancel();
