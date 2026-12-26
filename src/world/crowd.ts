import type { Cast } from './effects';
import type { Place } from './places';
/** Who is standing where, and why. Queues are long where a service is bad. Playgrounds are full where it is good. */
export interface Idler extends Cast { y?: number; play?: boolean }
export function scenes(p: Place, k: number, rnd: () => number): Idler[] {
  const S = p.site.spots as Partial<Record<string, { x: number; z: number }>>, t = p.site.t, out: Idler[] = [], big = p.id === 'village' ? 1 : p.id === 'town' ? 1.5 : 2.1, n = (v: number) => Math.round(v * k * big), g = (w = .5): 'f' | 'm' => rnd() < w ? 'f' : 'm', age = (a: number, b: number) => a + Math.floor(rnd() * (b - a));
  const queue = (x: number, z: number, dx: number, dz: number, c: number, w: number, a: [number, number]) => { for (let i = 0; i < c; i++) out.push({ x: x + dx * i * .82 + (rnd() - .5) * .3, z: z + dz * i * .82 + (rnd() - .5) * .3, ry: Math.atan2(-dx, -dz) + (rnd() - .5) * .7, g: g(w), age: age(...a) }); };
  const knot = (x: number, z: number, r: number, c: number, w: number, a: [number, number]) => { const s = rnd() * 6; for (let i = 0; i < c; i++) { const q = s + i / Math.max(3, c) * 6.283, R = r * (.75 + rnd() * .5); out.push({ x: x + Math.cos(q) * R, z: z + Math.sin(q) * R, ry: Math.atan2(-Math.cos(q), -Math.sin(q)) + (rnd() - .5) * .6, g: g(w), age: age(...a), wave: rnd() > .93 ? 1 : 0 }); } };
  const tap = S.lowtap ?? S.lake; if (tap) queue(tap.x - 1.7, tap.z + 1.3, -1, .06, n([10, 6, 3, 1][t.water]!), .86, [9, 60]); if (p.id === 'village') queue(31.6, 25.4, .3, 1, n([7, 4, 2, 0][t.water]!), .85, [14, 62]);
  if (S.clinic) { queue(S.clinic.x, S.clinic.z + .8, .25, 1, n([9, 6, 3, 1][t.health]!), .6, [6, 76]); }
  if (S.school) { knot(S.school.x + 2.5, S.school.z + 2.4, 1.5, n([2, 4, 6, 8][t.schools]!), .5, [6, 14]); for (let i = 0; i < n([2, 4, 6, 9][t.schools]!); i++) out.push({ x: S.school.x - 3 + rnd() * 9, z: S.school.z + 1 + rnd() * 5, ry: rnd() * 6, g: g(), age: age(6, 14), play: true, wave: rnd() > .7 ? 1 : 0 }); }
  if (S.market) for (let i = 0; i < n([3, 5, 7, 9][t.jobs]!); i++) out.push({ x: S.market.x - 8 + rnd() * 17, z: S.market.z - .6 + rnd() * 1.7, ry: (rnd() - .5) * 1.6, g: g(.6), age: age(17, 70) });
  if (S.busstand) queue(S.busstand.x, S.busstand.z, 1, .05, n([6, 5, 4, 3][t.roads]!), .5, [15, 68]); if (S.road) knot(S.road.x + 5, S.road.z + 1.8, 1.1, n([7, 5, 2, 1][t.jobs]!), .15, [20, 50]);
  if (S.office) knot(S.office.x + 1, S.office.z + 2.2, 1.2, n(4), .4, [30, 72]); if (S.homes) { knot(S.homes.x + 6, S.homes.z + 1.4, 1, n(4), .7, [5, 64]); knot(S.homes.x - 8, S.homes.z + 1, 1.1, n(4), .7, [5, 64]); } if (S.bank) knot(S.bank.x + 1.5, S.bank.z + 1.4, .9, n(3), .5, [28, 70]); if (S.river) knot(S.river.x + 3, S.river.z + 5, 1.2, n([1, 2, 3, 4][t.nature]!), .7, [16, 60]);
  if (p.id === 'village') { for (let i = 0; i < n(6); i++) { const q = 2 + i * .55; out.push({ x: -11.5 + Math.cos(q) * 3.15, z: 17 + Math.sin(q) * 3.15, ry: Math.atan2(Math.cos(q), Math.sin(q)), g: i % 3 ? 'm' : 'f', age: 58 + i * 3, sit: 1, y: .34 }); } knot(11, 5.6, 1, n(5), .2, [24, 70]); for (const [x, z] of [[46, -52], [46, -78], [-52, -46], [-52, -78], [-34, 78]] as const) for (let i = 0; i < n([1, 2, 3, 3][t.jobs]!); i++) out.push({ x: x - 9 + rnd() * 18, z: z - 7 + rnd() * 14, ry: rnd() * 6, g: g(.55), age: age(22, 62), sit: 0 }); }
  return out;
}
