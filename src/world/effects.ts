import * as THREE from 'three';
import { Builder, board, dispose, seeded } from './geo';
import { carShape } from './cars';
/** What a decision looks like in the street: water in the pots, a crew on the road, lamps, saplings, a notice with a crowd round it. */
export type EffectKind = 'water' | 'dry' | 'road' | 'build' | 'light' | 'plant' | 'notice' | 'care' | 'stall' | 'guard' | 'bus' | 'money' | 'stop';
export interface Cast { x: number; z: number; ry: number; g: 'f' | 'm'; age: number; wave?: number; sit?: number; outfit?: 'shirt' }
interface Live { kind: EffectKind; g: THREE.Group; t: number; x: number; z: number; grow: { m: THREE.Object3D; from: number; dur: number; axis: 'y' | 'x' | 'all' }[]; roll: { m: THREE.Object3D; from: number; to: number; at: number; dur: number }[]; jets: Jet[]; glow: THREE.Object3D[] }
interface Jet { x: number; y: number; z: number; vx: number; vy: number; vz: number; spread: number; grav: number; life: number; size: number; color: number; rate: number; until: number; floor: number }
interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; grav: number; floor: number }
const MAX = 420, M = new THREE.Matrix4(), C = new THREE.Color(), ease = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
const POT = [0xc8322b, 0xe0a526, 0x2f7d4f, 0x3a5a9b, 0xb0355a, 0xd9682b];

export class Effects {
  group = new THREE.Group(); private live: Live[] = []; private drops: Drop[] = []; private mesh: THREE.InstancedMesh; private next = 0; private rnd = seeded(77);
  constructor(private mat: THREE.Material, private glow: THREE.Material) {
    const m = this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ transparent: true, opacity: .86 }), MAX); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = MAX; for (let i = 0; i < MAX; i++) { this.drops.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, t: 9, life: 1, size: 0, grav: 0, floor: 0 }); m.setMatrixAt(i, M.makeScale(0, 0, 0)); } this.group.add(m);
  }
  clear(): void { for (const l of this.live) { dispose(l.g); l.g.removeFromParent(); } this.live = []; for (const d of this.drops) d.t = 99; }
  /** Builds the scene at a spot and returns the people who belong in it. ry is the way the scene faces. */
  spawn(kind: EffectKind, x: number, z: number, ry: number, o: { title?: string; shadow?: boolean } = {}): Cast[] {
    if (this.live.length > 6) { const old = this.live.shift()!; dispose(old.g); old.g.removeFromParent(); } const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; this.group.add(g); const r = this.rnd, L: Live = { kind, g, t: 0, x, z, grow: [], roll: [], jets: [], glow: [] }; this.live.push(L); const cast: Cast[] = [];
    const part = (fn: (b: Builder) => void, from = 0, dur = .8, axis: 'y' | 'x' | 'all' | 'still' = 'all', mat = this.mat) => { const b = new Builder(); fn(b); const m = b.mesh(mat, !!o.shadow); m.matrixAutoUpdate = true; g.add(m); if (axis !== 'still') { L.grow.push({ m, from, dur, axis }); m.scale.set(axis === 'y' ? 1 : .001, axis === 'x' ? 1 : .001, axis === 'y' ? 1 : .001); } return m; };
    const who = (lx: number, lz: number, face: number, g_: 'f' | 'm', age: number, more: Partial<Cast> = {}) => { const c = Math.cos(ry), s = Math.sin(ry); cast.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c, ry: ry + face, g: g_, age, ...more }); };
    const jet = (j: Partial<Jet>) => { const c = Math.cos(ry), s = Math.sin(ry), lx = j.x ?? 0, lz = j.z ?? 0, vx = j.vx ?? 0, vz = j.vz ?? 0; L.jets.push({ y: 1, vy: 0, spread: .3, grav: 9, life: 1, size: .05, color: 0x9fd8e6, rate: 60, until: 6, floor: .05, ...j, x: x + lx * c + lz * s, z: z - lx * s + lz * c, vx: vx * c + vz * s, vz: -vx * s + vz * c }); };
    switch (kind) {
      case 'water': case 'dry': {
        const wet = kind === 'water'; part(b => { b.disc(0, .06, .5, 2.4, 0x9c8a6a, 18); b.box(0, 0, -.5, .5, .25, .5, 0xb7ab94); b.cyl(0, .2, -.5, .07, .07, 1.15, 0x6e7f86, 7); b.beam([0, 1.25, -.5], [0, 1.25, .08], .055, 0x6e7f86); b.beam([0, 1.27, .08], [0, 1.08, .1], .05, 0xd9a441); }, 0, .01);
        if (wet) { part(b => b.disc(0, .075, .75, 1.7, 0x5b8f9b, 20, 1.2), .9, 2.4, 'all'); jet({ x: 0, y: 1.08, z: .1, vz: .5, vy: -.4, spread: .1, life: .7, size: .055, rate: 90, until: 1e9, floor: .3 }); jet({ x: 0, y: .34, z: .5, vy: 1.5, spread: 1, life: .5, size: .035, rate: 46, until: 5 }); }
        part(b => { for (let i = 0; i < 6; i++) { const px = -1.6 + i * .62, pz = 1.1 + (i % 2) * .45; b.ball(px, .24, pz, .24, POT[i]!, .9, 1); b.cyl(px, .4, pz, .1, .13, .1, POT[i]!, 8); if (wet) b.disc(px, .505, pz, .1, 0x6fb7c6, 8); } b.ball(0, .26, .52, .25, POT[1]!, .9, 1); }, 0, .01);
        who(-1.7, .5, 1.3, 'f', 34); who(1.7, .4, -1.3, 'f', 58); who(-2.4, 1.6, 1.9, 'f', 24); who(2.5, 1.7, -1.9, 'm', 40, { wave: wet ? 1 : 0 }); who(1.1, 1.9, 3.1, wet ? 'f' : 'm', 11, { wave: wet ? 1 : 0 }); break;
      }
      case 'road': {
        part(b => { b.flat(0, .07, 0, 3.4, 11, 0x3d3e42); for (let i = -2; i <= 2; i++) b.flat(0, .078, i * 2.2, .14, 1.2, 0xf3efe2); }, .3, 2.8, 'x'); const roller = part(b => { b.at(0, 0, 0, 0, () => { b.box(0, .7, .4, 1.5, .8, 2.2, 0xf2c230); b.box(0, 1.5, .9, 1.3, 1.1, 1, 0xe7e1d2); b.box(0, 2.6, .8, 1.6, .1, 1.5, 0xc8322b); b.tilt(0, .62, -1.25, 0, 0, Math.PI / 2, () => b.cyl(0, -.75, 0, .6, .6, 1.5, 0x5d646b, 16)); for (const k of [-.7, .7]) b.tilt(k, .5, 1.2, 0, 0, Math.PI / 2, () => b.cyl(0, -.12, 0, .5, .5, .24, 0x23262a, 12)); }); }, 0, .01, 'still'); L.roll.push({ m: roller, from: 4.6, to: -3.6, at: .2, dur: 3.6 });
        jet({ x: 0, y: .2, z: 0, vy: .8, spread: 1.6, grav: -.3, life: 1.6, size: .11, color: 0x8b8782, rate: 22, until: 4 }); part(b => { for (const [a, c] of [[-2.6, 4], [2.6, 4], [-2.6, -4.4], [2.6, -4.4]] as const) { b.cyl(a, 0, c, .22, .05, .7, 0xe2622c, 8); b.cyl(a, .3, c, .16, .13, .12, 0xf4efe2, 8); } }, 0, .4);
        who(-2.5, 1, 1.5, 'm', 30, { outfit: 'shirt' }); who(2.4, -.6, -1.5, 'm', 36, { outfit: 'shirt' }); who(2.7, 2.4, -1.9, 'f', 33); who(-2.8, -2.2, 1.2, 'm', 26, { outfit: 'shirt' }); break;
      }
      case 'build': {
        part(b => { b.box(0, 0, 0, 5, .25, 3.2, 0xb9ab8e); }, 0, .4); for (let i = 0; i < 5; i++) part(b => { b.box(0, .25 + i * .45, -1.4, 4.8, .43, .24, i % 2 ? 0xb25a38 : 0xa94f30); b.box(-2.3, .25 + i * .45, 0, .24, .43, 2.8, i % 2 ? 0xa94f30 : 0xb25a38); }, .4 + i * .5, .5, 'all'); part(b => { for (const px of [-2.7, 0, 2.7]) { b.cyl(px, 0, -1.9, .05, .05, 3.4, 0xc9a25a, 5); b.cyl(px, 0, -2.6, .05, .05, 3.4, 0xc9a25a, 5); } for (const py of [1.5, 2.8]) { b.beam([-2.9, py, -1.9], [2.9, py, -1.9], .045, 0xc9a25a); b.box(0, py, -2.25, 5.6, .06, .7, 0x9c7a45); } }, 0, .5, 'y');
        part(b => { for (let i = 0; i < 14; i++) b.box(2.9 + (i % 4) * .28, Math.floor(i / 4) * .14, 1.5 + (i % 2) * .16, .26, .13, .14, 0xb25a38); b.ball(-3.2, 0, 1.6, .7, 0xc9bd9e, .6, 1); }, 0, .3); jet({ x: 0, y: .5, z: -1, vy: .5, spread: 2.2, grav: -.1, life: 1.5, size: .09, color: 0xcdbb95, rate: 16, until: 3.6 });
        who(-1.3, .6, 3, 'm', 30, { outfit: 'shirt' }); who(1.2, .5, 3.3, 'f', 34); who(2.4, 1.7, -2, 'm', 40, { outfit: 'shirt' }); who(-3, 2.2, 1.4, 'f', 29); break;
      }
      case 'light': {
        for (let i = -1; i <= 1; i++) { part(b => { b.cyl(i * 3.2, 0, 0, .09, .06, 4.6, 0x5d6a6e, 7); b.beam([i * 3.2, 4.5, 0], [i * 3.2, 4.7, .9], .045, 0x5d6a6e); b.box(i * 3.2, 4.62, 1, .32, .1, .5, 0x39464a); }, .2 + (i + 1) * .45, .7, 'y'); const s = part(b => { b.ball(i * 3.2, 4.55, 1, .16, 0xffd98a, 1, 1); b.disc(i * 3.2, .08, 1.2, 1.9, 0xe9c987, 18); }, 1 + (i + 1) * .45, .35, 'all', this.glow); L.glow.push(s); }
        jet({ x: 0, y: 4.6, z: 1, vy: 1, spread: 1.6, life: .5, size: .03, color: 0xffd98a, rate: 24, until: 2 }); who(-1.4, 1.5, .4, 'f', 19); who(-.6, 1.8, -.4, 'f', 18); who(2.2, .6, -2.4, 'm', 33, { outfit: 'shirt', wave: 1 }); break;
      }
      case 'plant': {
        for (let i = 0; i < 9; i++) part(b => { const px = -3 + (i % 3) * 3, pz = -2.2 + Math.floor(i / 3) * 2.2; b.cyl(px, 0, pz, .07, .04, .9, 0x6a5038, 5); b.ball(px, 1.15, pz, .42 + r() * .16, [0x4f8a3c, 0x5f9a45, 0x3f7a36][i % 3]!, 1.15, 1); for (const [a, c] of [[-.4, -.4], [.4, -.4], [0, .45]] as const) b.cyl(px + a, 0, pz + c, .025, .025, 1, 0xb5342c, 4); }, .1 + i * .22, .7); jet({ x: 1.2, y: 1, z: 1.4, vx: -.8, vy: .4, spread: .5, life: .7, size: .035, rate: 40, until: 4 });
        who(1.7, 1.6, -2.3, 'f', 31); who(-1.5, 1.2, 1.6, 'm', 12); who(-1.6, -1, 1.1, 'f', 11); who(3.9, -.2, -1.6, 'm', 63); break;
      }
      case 'notice': case 'stop': {
        const stop = kind === 'stop', t = (o.title ?? 'Notice').slice(0, 54); part(b => { for (const k of [-1.35, 1.35]) b.cyl(k, 0, 0, .06, .06, 2.9, 0x6b4527, 6); b.box(0, 1.2, -.05, 3.1, 1.6, .07, 0x6b4527); }, 0, .5, 'y'); const m = board([{ t: stop ? 'STAY ORDER' : 'NOTICE', size: .3, color: stop ? '#8a1c15' : '#0f4a51' }, { t, size: .2, color: '#26221d', weight: 560 }], '#fbf6e6', 2.8, 1.35, { border: stop ? '#ad271d' : '#1d6a73' }); m.position.set(0, 2, .02); g.add(m); L.grow.push({ m, from: .4, dur: .4, axis: 'all' }); if (stop) part(b => { b.beam([-2.2, 1, 1.5], [2.2, 1, 1.5], .07, 0xc8322b); for (const k of [-2.2, 2.2]) b.cyl(k, 0, 1.5, .08, .08, 1.1, 0xf4efe2, 7); }, .2, .5);
        [[-1.5, 2.3], [-.5, 2.7], [.6, 2.4], [1.6, 2.8], [0, 3.6], [-1.9, 3.5]].forEach(([a, c], i) => who(a!, c!, Math.PI + (i - 2.5) * -.08, i % 2 ? 'f' : 'm', 24 + i * 7)); break;
      }
      case 'care': {
        part(b => { for (const [a, c] of [[-1.8, -1.3], [1.8, -1.3], [-1.8, 1.3], [1.8, 1.3]] as const) b.cyl(a, 0, c, .05, .05, 2.2, 0x9aa7a4, 5); b.hip(0, 2.2, 0, 4.2, .9, 3.2, 0xf4f6f0, .3); b.box(0, 2.5, 1.62, .5, .16, .04, 0x2f8f7a); b.box(0, 2.34, 1.63, .16, .48, .04, 0x2f8f7a); }, .1, .9, 'y'); part(b => { b.box(0, 0, -.2, 2, .75, .7, 0xe8e0cf); b.box(-.5, .75, -.2, .3, .2, .3, 0x2f8f7a); b.box(.3, .75, -.2, .4, .12, .3, 0xf4efe2); b.box(1.9, 0, 1.9, 1.7, .42, .4, 0x7d5a36); }, .4, .5);
        who(-.3, -.8, 0, 'f', 32); who(.5, -.8, .1, 'm', 38, { outfit: 'shirt' }); who(-.2, 1, 3.1, 'f', 66); who(-.7, 1.9, 2.9, 'm', 9); who(-1.1, 2.7, 2.9, 'f', 41); who(1.6, 1.95, 3.1, 'm', 70, { sit: 1 }); break;
      }
      case 'stall': {
        for (let i = 0; i < 3; i++) part(b => { const px = -3 + i * 3; b.box(px, 0, 0, 2.2, .85, 1, 0x9c6b3c); b.tilt(px, 2.3, .2, .18, 0, 0, () => b.box(0, 0, 0, 2.6, .06, 1.9, [0xc8322b, 0xe0a526, 0x1f7a82][i]!)); for (const k of [-1.1, 1.1]) b.cyl(px + k, 0, -.5, .04, .04, 2.3, 0x6b4527, 5); for (let q = 0; q < 6; q++) b.ball(px - .8 + (q % 3) * .75, .98, -.2 + Math.floor(q / 3) * .4, .2, [0xd9682b, 0x7fa23a, 0xc8322b, 0xe0a526][(q + i) % 4]!); }, .1 + i * .4, .7);
        who(-3, -.9, 0, 'f', 44); who(0, -.9, 0, 'm', 39); who(3, -.9, 0, 'f', 28); who(-2.4, 1.6, 3, 'm', 34); who(.6, 1.7, 3.2, 'f', 30); who(2.4, 1.8, 3.1, 'm', 61); break;
      }
      case 'guard': {
        part(b => { b.box(0, 0, 0, 1.7, 2.4, 1.6, 0xe7e1d2); b.box(0, 1.1, .82, 1.1, .8, .04, 0x40606b); b.box(0, 2.4, 0, 2.1, .16, 2, 0x1c3f6e); b.box(0, 0, .85, 1.72, .5, .02, 0x1c3f6e); }, .1, .8, 'y'); L.glow.push(part(b => { b.box(-.4, 2.58, .3, .4, .18, .3, 0x3f7bd9); b.box(.4, 2.58, .3, .4, .18, .3, 0xd9443a); }, .9, .2, 'all', this.glow)); who(-1.5, 1, .3, 'm', 34, { outfit: 'shirt' }); who(1.5, 1, -.3, 'f', 30); who(.2, 2.6, 2.9, 'f', 20); who(-.5, 2.8, 2.6, 'f', 21); break;
      }
      case 'bus': { const m = carShape('bus').mesh(this.mat, !!o.shadow); m.matrixAutoUpdate = true; const h = new THREE.Group(); h.add(m); m.rotation.y = Math.PI / 2; g.add(h); L.roll.push({ m: h, from: 26, to: 0, at: 0, dur: 2.6 }); who(-2.4, 1.6, 1.4, 'f', 23); who(-2.5, .4, 1.6, 'm', 46); who(-2.7, -.8, 1.6, 'f', 55); who(-2.6, 2.7, 1.3, 'm', 17, { wave: 1 }); break; }
      case 'money': {
        part(b => { b.box(0, 0, 0, 2.6, .8, .9, 0x8a5f38); b.box(-.6, .8, 0, .5, .06, .35, 0x2f6b46); b.box(.4, .8, .1, .6, .1, .4, 0xf4efe2); b.box(0, 1.9, -1.1, 3, .6, .05, 0x1d6a73); for (const k of [-1.4, 1.4]) b.cyl(k, 0, -1.1, .04, .04, 2.5, 0x6b4527, 5); }, .1, .6); who(-.5, -.75, 0, 'm', 45, { outfit: 'shirt' }); who(.6, -.75, 0, 'f', 37); for (let i = 0; i < 6; i++) who(-.4 - (i % 2) * .25, 1.1 + i * .85, 3.1, i % 3 ? 'f' : 'm', 32 + i * 8); break;
      }
    }
    return cast;
  }
  update(dt: number, t: number): void {
    for (const L of this.live) {
      L.t += dt; for (const k of L.grow) { const v = Math.max(.001, ease((L.t - k.from) / k.dur)); k.m.scale.set(k.axis === 'y' ? 1 : v, k.axis === 'x' ? 1 : v, k.axis === 'y' ? 1 : v); } for (const k of L.roll) k.m.position.z = k.from + (k.to - k.from) * ease((L.t - k.at) / k.dur);
      if (L.kind === 'guard') for (const m of L.glow) m.visible = Math.sin(t * 5) > -.4;
      for (const j of L.jets) if (L.t < j.until && L.t > .4) { let n = j.rate * dt * (L.t > 14 ? .35 : 1); while (n > 0) { if (n < 1 && this.rnd() > n) break; n--; const d = this.drops[this.next]!, i = this.next; this.next = (this.next + 1) % MAX; const s = () => (this.rnd() - .5) * j.spread; Object.assign(d, { x: j.x + s() * .3, y: j.y, z: j.z + s() * .3, vx: j.vx + s(), vy: j.vy + s() * .4, vz: j.vz + s(), t: 0, life: j.life * (.7 + this.rnd() * .5), size: j.size * (.7 + this.rnd() * .7), grav: j.grav, floor: j.floor }); this.mesh.setColorAt(i, C.setHex(j.color)); this.mesh.instanceColor!.needsUpdate = true; } }
    }
    let any = false; for (let i = 0; i < MAX; i++) { const d = this.drops[i]!; if (d.t > d.life + .3) continue; any = true; d.t += dt; d.vy -= d.grav * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < d.floor) d.t = 99; const k = d.t > d.life ? 0 : d.size * Math.min(1, (d.life - d.t) * 5); M.makeScale(k, k * (d.grav > 4 ? 1.8 : 1), k); M.setPosition(d.x, d.y, d.z); this.mesh.setMatrixAt(i, M); } if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** The usual picture for each service, when the law itself does not suggest a better one. */
export const PICTURE: Record<string, EffectKind> = { water: 'water', roads: 'road', schools: 'build', health: 'care', power: 'light', homes: 'build', jobs: 'stall', safety: 'guard', nature: 'plant' };
const BY_TOPIC: Record<string, EffectKind> = { bus: 'bus', auto: 'bus', train: 'bus', metro: 'bus', tree: 'plant', forest: 'plant', light: 'light', solar: 'light', police: 'guard', womensafe: 'guard', camera: 'guard', clinic: 'care', doctor: 'care', medicine: 'care', vaccine: 'care', ambulance: 'bus', lake: 'water', borewell: 'water', tap: 'water', tanker: 'water', valve: 'water', drain: 'road', road: 'road', bridge: 'road', market: 'stall', craft: 'stall', meal: 'stall', ration: 'stall' };
export function pictureFor(svc: string, act = '', topic = '', stopped = false): EffectKind {
  if (stopped) return 'stop'; if (['cash', 'subsidy', 'lend', 'waive', 'insure', 'reward', 'raise', 'floor'].includes(act)) return 'money'; if (['ban', 'fine', 'limit', 'require', 'punish', 'publish', 'inspect', 'ask', 'tax', 'cuttax', 'deadline', 'capprice', 'close', 'allow', 'teach', 'digital', 'reserve', 'share'].includes(act) && !['valve', 'tap'].includes(topic)) return 'notice'; return BY_TOPIC[topic] ?? PICTURE[svc] ?? 'notice';
}
