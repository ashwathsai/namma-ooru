import * as THREE from 'three';
import { Builder } from './geo';
/** Every person in the game, crowds included, is drawn by five instanced meshes. Legs and arms move in the vertex shader. */
export type Outfit = 'sari' | 'shirt' | 'veshti' | 'kurta' | 'frock';
export const OUTFITS: Outfit[] = ['sari', 'shirt', 'veshti', 'kurta', 'frock'];
export interface Look { outfit: Outfit; top: number; bottom: number; skin: number; hair: number; scale: number }
export interface Person extends Look { x: number; y: number; z: number; ry: number; phase: number; swing: number; sit: number; wave: number; show: boolean; i: number; id?: string }
const PART = { skin: 0, top: 1, bottom: 2, hair: 3, raw: 4 } as const;
const SKIN = [0x5a3826, 0x6b452e, 0x7d5338, 0x8f6345, 0xa67652, 0x4a2e20], HAIR = [0x17120f, 0x1d1613, 0x241a15], GREY = 0xb9b4ab;
const TOPS = [0xc8322b, 0x1f6f78, 0xe0a526, 0x3a5a9b, 0x7c3f7d, 0x2f7d4f, 0xe4d9c0, 0xd9682b, 0x5aa0a6, 0xb0355a, 0x8b9a3b, 0xf0ead8];
const BOTTOMS = [0x26314a, 0x3b3a36, 0x5a4632, 0x274b46, 0x4b2b2e, 0x2d2f33];
export function lookFor(seed: number, g: 'f' | 'm', age: number): Look {
  const r = (n: number) => ((seed * 2654435761 + n * 40503) >>> 0) % 997, top = TOPS[r(1) % TOPS.length]!, skin = SKIN[r(2) % SKIN.length]!, hair = age > 58 ? GREY : HAIR[r(3) % HAIR.length]!;
  if (age < 15) return { outfit: g === 'f' ? 'frock' : 'shirt', top: 0xf2efe6, bottom: g === 'f' ? 0x2c5f8a : 0x2c4a7a, skin, hair, scale: .56 + age * .024 };
  if (g === 'f') return { outfit: age < 28 || r(4) % 5 === 0 ? 'kurta' : 'sari', top, bottom: TOPS[(r(1) + 4) % TOPS.length]!, skin, hair, scale: .95 + (r(5) % 8) * .01 };
  return { outfit: age > 45 || r(6) % 3 === 0 ? 'veshti' : 'shirt', top: age > 45 ? 0xf0ece0 : top, bottom: age > 45 || r(6) % 3 === 0 ? 0xf3f0e6 : BOTTOMS[r(7) % BOTTOMS.length]!, skin, hair, scale: 1 + (r(5) % 8) * .01 };
}
function bodyGeometry(o: Outfit): THREE.BufferGeometry {
  const b = new Builder(), part: number[] = [], limb: number[] = [], add = (p: number, l: number, fn: () => void) => { const a = b.p.length / 3; fn(); for (let k = a; k < b.p.length / 3; k++) { part.push(p); limb.push(l); } };
  const skirt = o === 'sari' || o === 'frock', long = o === 'veshti' || o === 'kurta';
  for (const s of [-1, 1]) { const L = s < 0 ? 1 : 2; add(skirt || long ? PART.bottom : PART.bottom, L, () => b.cyl(s * .1, .46, 0, .075, .1, .42, 0xffffff, 6)); add(o === 'frock' || o === 'veshti' ? PART.skin : PART.bottom, L + 4, () => b.cyl(s * .1, .07, 0, .055, .075, .4, 0xffffff, 6)); add(PART.raw, L + 4, () => b.box(s * .1, 0, .035, .1, .07, .23, 0x3a2b22)); }
  if (skirt) add(PART.bottom, 0, () => b.cyl(0, o === 'frock' ? .42 : .08, 0, o === 'frock' ? .27 : .235, .15, o === 'frock' ? .52 : .86, 0xffffff, 9)); else if (o === 'veshti') add(PART.bottom, 0, () => b.cyl(0, .3, 0, .2, .165, .62, 0xffffff, 8)); else if (o === 'kurta') add(PART.top, 0, () => b.cyl(0, .52, 0, .215, .17, .42, 0xffffff, 8));
  add(PART.top, 0, () => { b.cyl(0, .88, 0, .165, .2, .34, 0xffffff, 10); b.cyl(0, 1.22, 0, .2, .175, .08, 0xffffff, 10); b.cyl(0, 1.3, 0, .175, .07, .08, 0xffffff, 10); });
  if (o === 'sari') add(PART.bottom, 0, () => { const L = [[.2, .86], [.02, .86], [-.2, 1.3], [-.09, 1.36]]; for (const k of [1, -1]) { const q = L.map(([x, y]) => [x!, y!, k * (.215 - Math.abs(x!) * .32)]); b.face(k > 0 ? q : [...q].reverse(), 0xffffff); } b.face([[-.2, 1.3, .152], [-.2, 1.3, -.152], [-.09, 1.375, -.18], [-.09, 1.375, .18]], 0xffffff); b.face([[-.23, 1.3, -.17], [-.07, 1.36, -.2], [-.05, .66, -.25], [-.25, .6, -.22]], 0xffffff); }); if (o === 'kurta') add(PART.bottom, 0, () => { b.box(-.12, .8, .19, .07, .52, .03, 0xffffff); b.box(.12, .8, .19, .07, .52, .03, 0xffffff); });
  if (o === 'veshti') add(PART.raw, 0, () => b.box(.14, .92, .17, .07, .4, .035, 0xd9a441)); add(PART.skin, 0, () => b.cyl(0, 1.34, 0, .055, .055, .1, 0xffffff, 6)); add(PART.skin, 0, () => b.ball(0, 1.54, 0, .125, 0xffffff, 1.14, 1)); add(PART.hair, 0, () => { b.ball(0, 1.59, -.028, .131, 0xffffff, .98, 1); if (o === 'sari') b.ball(0, 1.52, -.15, .07, 0xffffff); if (o === 'kurta' || o === 'frock') b.cyl(0, 1.12, -.12, .03, .055, .4, 0xffffff, 5); if (o === 'veshti' || o === 'shirt') b.box(0, 1.475, .125, .085, .018, .015, 0xffffff); });
  add(PART.raw, 0, () => { b.box(-.045, 1.545, .118, .026, .022, .016, 0x14100e); b.box(.045, 1.545, .118, .026, .022, .016, 0x14100e); if (o === 'sari') b.box(0, 1.605, .122, .018, .018, .01, 0xc8322b); });
  for (const s of [-1, 1]) { const L = s < 0 ? 3 : 4; add(PART.top, L, () => { b.cyl(s * .228, 1.05, 0, .055, .068, .24, 0xffffff, 7); b.ball(s * .222, 1.285, 0, .072, 0xffffff, .9, 1); }); add(PART.skin, L, () => { b.cyl(s * .235, .78, .01, .04, .05, .28, 0xffffff, 6); b.ball(s * .235, .75, .015, .05, 0xffffff); }); }
  const g = b.geometry(); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setAttribute('aLimb', new THREE.Float32BufferAttribute(limb, 1)); return g;
}
function bodyMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float aPart; attribute float aLimb; attribute vec4 aMove; attribute vec3 aTop; attribute vec3 aBottom; attribute vec3 aSkin; attribute vec3 aHair;
vec3 rx(vec3 p, float piv, float a){ float c=cos(a), s=sin(a); vec3 q=p; q.y-=piv; return vec3(q.x, q.y*c - q.z*s + piv, q.y*s + q.z*c); }`)
      .replace('#include <color_vertex>', `vColor = vec4(1.0); vColor.rgb = aPart<.5 ? aSkin : aPart<1.5 ? aTop : aPart<2.5 ? aBottom : aPart<3.5 ? aHair : color.rgb;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; float sw = sin(aMove.x)*aMove.y; float sit = aMove.z;
if(aLimb>.5 && aLimb<2.5){ float a = (aLimb<1.5?1.:-1.)*sw; transformed = rx(transformed,.88,mix(a,-1.5,sit)); }
else if(aLimb>4.5){ float a=(aLimb<5.5?1.:-1.)*sw; if(sit>.5){ transformed.y += .42*0.95; transformed.z += .42; } else { vec3 k=rx(transformed,.47,max(0.,-a)*.9+aMove.y*.12); transformed=rx(k,.88,a); } }
else if(aLimb>2.5){ float a=(aLimb<3.5?-1.:1.)*sw*.8; if(aLimb>3.5) a=mix(a,-2.7+sin(aMove.x*2.)*.25,aMove.w); if(sit>.5) a=mix(-.75,a,aMove.w); transformed=rx(transformed,1.3,a); }
else if(sit>.5 && aPart>1.5 && aPart<2.5 && transformed.y<.86){ float t=(.86-transformed.y); transformed.z += min(t,.42); transformed.y = mix(transformed.y,.84+transformed.z*.02 - max(0.,t-.42)*.9,1.); transformed.x*=.9; }
transformed.y += abs(cos(aMove.x))*aMove.y*.05;`);
  }; return m;
}
const col = new THREE.Color(), mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
export class People {
  group = new THREE.Group(); private meshes = {} as Record<Outfit, THREE.InstancedMesh>; private lists: Record<Outfit, Person[]> = { sari: [], shirt: [], veshti: [], kurta: [], frock: [] }; private dirty = new Set<Outfit>();
  constructor(private max: number, shadows: boolean) { const mat = bodyMaterial(); for (const o of OUTFITS) { const g = bodyGeometry(o); for (const [n, k] of [['aMove', 4], ['aTop', 3], ['aBottom', 3], ['aSkin', 3], ['aHair', 3]] as const) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(n === 'aMove' ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage); g.setAttribute(n, a); } const m = new THREE.InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.castShadow = shadows; this.meshes[o] = m; this.group.add(m); } }
  add(l: Look, x: number, y: number, z: number, ry: number, id?: string): Person | null { const list = this.lists[l.outfit]; if (list.length >= this.max) return null; const p: Person = { ...l, x, y, z, ry, phase: (x * 3.1 + z * 1.7) % 6.28, swing: 0, sit: 0, wave: 0, show: true, i: list.length, id }; list.push(p); this.dirty.add(l.outfit); return p; }
  remove(pred: (p: Person) => boolean): void { for (const o of OUTFITS) { const n = this.lists[o].filter(p => !pred(p)); if (n.length !== this.lists[o].length) { this.lists[o] = n; n.forEach((p, i) => { p.i = i; }); this.dirty.add(o); } } }
  clear(): void { this.remove(() => true); }
  recolor(p: Person): void { this.dirty.add(p.outfit); }
  private near = {} as Record<Outfit, Person[]>; private tick = 0;
  /** Only people within `far` metres of the camera are drawn. Who that is gets checked a few times a second. */
  update(cx = 0, cz = 0, far = 1e6): void {
    const again = far < 1e6 && this.tick++ % 12 === 0;
    for (const o of OUTFITS) {
      const m = this.meshes[o], g = m.geometry; if (again || this.dirty.has(o) || !this.near[o]) { const was = this.near[o], now = far < 1e6 ? this.lists[o].filter(p => (p.x - cx) ** 2 + (p.z - cz) ** 2 < far * far) : [...this.lists[o]]; if (!was || was.length !== now.length || now.some((p, i) => p !== was[i])) this.dirty.add(o); this.near[o] = now; }
      const list = this.near[o]; m.count = list.length; if (!list.length) { this.dirty.delete(o); continue; } const mv = g.attributes.aMove as THREE.InstancedBufferAttribute, A = mv.array as Float32Array;
      if (this.dirty.has(o)) { const set = (n: string, k: 'top' | 'bottom' | 'skin' | 'hair') => { const a = g.attributes[n] as THREE.InstancedBufferAttribute; list.forEach((p, i) => { col.setHex(p[k]); a.setXYZ(i, col.r, col.g, col.b); }); a.needsUpdate = true; }; set('aTop', 'top'); set('aBottom', 'bottom'); set('aSkin', 'skin'); set('aHair', 'hair'); this.dirty.delete(o); }
      for (let i = 0; i < list.length; i++) { const p = list[i]!; q.setFromAxisAngle(up, p.ry); const s = p.show ? p.scale : 0; mat4.compose(P.set(p.x, p.y - p.sit * .4 * p.scale, p.z), q, S.set(s, s, s)); m.setMatrixAt(i, mat4); const k = i * 4; A[k] = p.phase; A[k + 1] = p.swing; A[k + 2] = p.sit; A[k + 3] = p.wave; }
      m.instanceMatrix.needsUpdate = true; mv.needsUpdate = true;
    }
  }
  get count() { return OUTFITS.reduce((t, o) => t + this.lists[o].length, 0); }
}
