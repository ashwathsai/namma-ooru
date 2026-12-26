/** The score. Every tune here was written for this game: short phrases on old Indian scales, over a drone and hand drums, in a count of eight.
 *  This file only decides which note comes when. audio.ts turns the notes into sound. */
export type Mood = 'day' | 'night' | 'worry' | 'race' | 'hope';
/** [step of the scale or null for silence, beats]. Step 5 is the first note an octave up; steps below zero go under. */
export type Phrase = [number | null, number][];
interface Score { /** Semitones above Sa. */ scale: number[]; /** Seconds in one beat. */ beat: number; drums: string; lead: 'flute' | 'pluck'; lines: Phrase[]; order: number[] }
const SA = 146.83;
export const SCORES: Record<Mood, Score> = {
  day: { scale: [0, 2, 4, 7, 9], beat: .43, drums: 'D..t.dt.', lead: 'pluck', order: [0, 1, 0, 2, -1, 3, 1, 4, -1, -1], lines: [
    [[2, 1], [3, 1], [4, 2], [3, 1], [2, 1], [1, 2]], [[2, .5], [1, .5], [0, 1], [1, 2], [2, 1], [1, 1], [0, 2]], [[4, 1], [5, 1], [6, 2], [5, 1], [4, 1], [3, 2]], [[5, 1.5], [4, .5], [3, 1], [2, 1], [3, 2], [null, 2]], [[2, 1], [1, 1], [0, 1], [-1, 1], [0, 4]]] },
  night: { scale: [0, 3, 5, 8, 10], beat: .62, drums: 'D.....t.', lead: 'flute', order: [0, -1, 1, -1, 2, -1, 3, -1], lines: [
    [[2, 2], [3, 1], [4, 1], [3, 4]], [[4, 1], [5, 3], [4, 2], [3, 2]], [[3, 2], [2, 1], [1, 1], [2, 4]], [[1, 1], [2, 1], [1, 2], [0, 4]]] },
  worry: { scale: [0, 2, 3, 7, 9], beat: .5, drums: 'D.d.D.dt', lead: 'flute', order: [0, 1, -1, 2, 0, 3, -1], lines: [
    [[2, 3], [1, 1], [0, 4]], [[3, 1], [4, 1], [3, 2], [2, 4]], [[5, 2], [4, 1], [3, 1], [2, 2], [1, 2]], [[2, .5], [1, .5], [2, 1], [0, 2], [-1, 1], [0, 3]]] },
  race: { scale: [0, 2, 4, 7, 11], beat: .34, drums: 'Dtdt.tdD', lead: 'pluck', order: [0, 1, 0, 2, 3, 3, -1], lines: [
    [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [3, 1], [2, 2]], [[5, 1], [4, 1], [3, 2], [4, 1], [5, 1], [6, 2]], [[7, 1], [6, 1], [5, 1], [4, 1], [5, 4]], [[3, .5], [4, .5], [5, 1], [3, .5], [4, .5], [5, 1], [6, 1], [5, 1], [3, 2]]] },
  hope: { scale: [0, 2, 4, 7, 9], beat: .4, drums: 'D.tdD.tt', lead: 'flute', order: [0, 1, 2, 3, -1], lines: [
    [[0, 1], [2, 1], [3, 2], [4, 1], [5, 3]], [[7, 2], [6, 1], [5, 1], [4, 2], [5, 2]], [[6, 1], [5, 1], [4, 1], [3, 1], [4, 1], [2, 3]], [[3, 1], [4, 1], [6, 2], [5, 4]]] }
};
export const pitch = (m: Mood, step: number): number => { const s = SCORES[m].scale, n = s.length, oct = Math.floor(step / n); return SA * 2 * 2 ** ((s[((step % n) + n) % n]! + 12 * oct) / 12); };
/** Notes that begin in this bar, with the beat they begin on. A bar has eight beats. */
export function bar(m: Mood, n: number): { at: number; f: number; long: number }[] { const S = SCORES[m], i = S.order[n % S.order.length]!; if (i < 0) return []; let at = 0; const out: { at: number; f: number; long: number }[] = []; for (const [step, long] of S.lines[i]!) { if (step !== null) out.push({ at, f: pitch(m, step), long }); at += long; } return out; }
