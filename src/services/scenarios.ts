import { readMade, type Made } from '../sim/scenario';
import { read } from '../sim/idea/index';
import { namesReal, storyReal } from '../real/names';
/** Player-made scenarios as text: a code to share, and the checks that run before anybody else can see the words. The game and the server use the same file. */
const to64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), from64 = (t: string): Uint8Array => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const packMade = (m: Made): string => to64(new TextEncoder().encode(JSON.stringify(m)));
export function unpackMade(code: string): Made | null { const c = code.trim().replace(/^.*#s=/, ''); if (!/^[\w-]{40,4000}$/.test(c)) return null; try { return readMade(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(from64(c)))); } catch { return null; } }
/** Words that insult or abuse. A short list on purpose: a person still reads every scenario before it is public. */
const RUDE = /\b(f+u+c+k\w*|sh[i1]t(s|ty)?|b[i1]tch(es|y)?|bastards?|assholes?|cunts?|n[i1]gg(er|a)s?|fagg?ots?|whores?|sluts?|chutiy\w*|choot|madar?chod\w*|b[eh]+a?nchod\w*|bhosd\w*|gaand(u|oo)?|randi|harami|haramzad\w*|thevd[iy]\w*|otha|pundai?|chamar|bhangi|paki)\b|தேவடியா|ஓத்தா|புண்டை|मादरचोद|भेनचोद|बहनचोद|भोसड़|चूतिया|रंडी|हरामी/iu;
/** Why this text cannot be shown to other players. Empty means a person may now look at it. */
export function badText(m: Made): string {
  const t = `${m.title}. ${m.story}`; if (/(https?:|www\.|\b[\w-]+\.(com|in|org|net|io|me|co|gg|xyz)\b|@\w)/i.test(`${t} ${m.by}`)) return 'Links and addresses are not allowed.'; if (/(\d[\s-]?){8,}/.test(`${t} ${m.by}`)) return 'Phone numbers are not allowed.'; if (RUDE.test(`${t} ${m.by}`)) return 'Some of these words insult people. Please change them.';
  if (storyReal(t) || namesReal(m.by, false)) return 'Real politicians and parties are not part of the game. Please use invented names.'; for (const part of t.split(/(?<=[.!?।])\s+/)) if (read(part, 'state').law?.level === 'refuse') return 'The story asks for harm to people. That cannot be shared.'; return '';
}
export const WHY = { hate: 'It attacks people for who they are', real: 'It names a real person or party', private: 'It shares private details', rude: 'It uses abusive words', broken: 'It does not work', other: 'Something else' } as const;
export type Why = keyof typeof WHY;

export const rude = (t: string): boolean => RUDE.test(t);
