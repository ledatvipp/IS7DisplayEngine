import * as THREE from 'three';

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];

export type GeneratorArchetype = 'noble_beast' | 'winged_raptor' | 'quadruped_fox';

export interface GeneratorPalette {
  label: string;
  main: string;
  secondary: string;
  belly: string;
  dark: string;
  trim: string;
  accent: string;
  emissive: string;
  eye: string;
  claw: string;
}

export const GENERATOR_PALETTES: Record<string, GeneratorPalette> = {
  astral_gold: {
    label: 'Astral Gold',
    main: 'smooth_quartz', secondary: 'snow_block', belly: 'white_concrete',
    dark: 'blue_concrete', trim: 'gold_block', accent: 'diamond_block',
    emissive: 'ochre_froglight', eye: 'light_blue_concrete', claw: 'gold_block',
  },
  obsidian_ember: {
    label: 'Obsidian Ember',
    main: 'polished_blackstone', secondary: 'black_concrete', belly: 'gray_concrete',
    dark: 'obsidian', trim: 'orange_concrete', accent: 'red_concrete',
    emissive: 'shroomlight', eye: 'yellow_concrete', claw: 'bone_block',
  },
  jade_celestial: {
    label: 'Jade Celestial',
    main: 'oxidized_copper', secondary: 'prismarine', belly: 'smooth_sandstone',
    dark: 'stripped_warped_hyphae', trim: 'gold_block', accent: 'emerald_block',
    emissive: 'verdant_froglight', eye: 'yellow_concrete', claw: 'bone_block',
  },
  frost_aurora: {
    label: 'Frost Aurora',
    main: 'snow_block', secondary: 'packed_ice', belly: 'smooth_quartz',
    dark: 'blue_concrete', trim: 'light_blue_concrete', accent: 'diamond_block',
    emissive: 'sea_lantern', eye: 'cyan_concrete', claw: 'packed_ice',
  },
  amethyst_void: {
    label: 'Amethyst Void',
    main: 'purple_concrete', secondary: 'magenta_concrete', belly: 'smooth_quartz',
    dark: 'crying_obsidian', trim: 'amethyst_block', accent: 'pink_concrete',
    emissive: 'pearlescent_froglight', eye: 'light_blue_concrete', claw: 'amethyst_block',
  },
  crimson_phoenix: {
    label: 'Crimson Phoenix',
    main: 'red_concrete', secondary: 'orange_concrete', belly: 'yellow_concrete',
    dark: 'nether_wart_block', trim: 'gold_block', accent: 'orange_terracotta',
    emissive: 'shroomlight', eye: 'yellow_concrete', claw: 'gold_block',
  },
  sakura_spirit: {
    label: 'Sakura Spirit',
    main: 'pink_concrete', secondary: 'snow_block', belly: 'smooth_quartz',
    dark: 'magenta_terracotta', trim: 'gold_block', accent: 'cherry_leaves',
    emissive: 'pearlescent_froglight', eye: 'magenta_concrete', claw: 'bone_block',
  },
  abyssal_tide: {
    label: 'Abyssal Tide',
    main: 'blue_concrete', secondary: 'cyan_concrete', belly: 'smooth_quartz',
    dark: 'blue_terracotta', trim: 'prismarine', accent: 'light_blue_concrete',
    emissive: 'sea_lantern', eye: 'yellow_concrete', claw: 'bone_block',
  },
};

export interface GeneratedBundle {
  model: {
    schemaVersion: 1;
    id: string;
    displayName: string;
    units: 'block';
    basis: 'engine_y_up_z_forward';
    bones: { id: string; parent?: string; pivot: Vec3; rotation: Quat; scale: Vec3 }[];
    parts: {
      id: string;
      bone: string;
      type: 'block';
      blockState: string;
      translation: Vec3;
      rotation: Quat;
      scale: Vec3;
      origin: 'center';
      lodGroup: string;
      far?: boolean;
    }[];
    animations: string[];
  };
  clips: Record<string, {
    schemaVersion: 1;
    id: string;
    durationSeconds: number;
    loop: boolean;
    tracks: {
      bone: string;
      channel: 'TRANSLATION' | 'ROTATION' | 'SCALE';
      interpolation?: 'LINEAR' | 'SMOOTHSTEP' | 'CATMULLROM' | 'EASE_IN_OUT' | 'STEP';
      keys: { t: number; value: Vec3 | Quat }[];
    }[];
    events: { t: number; name: string }[];
  }>;
}

const PX = 0.04;
const DEG = Math.PI / 180;
const sin = Math.sin;
const cos = Math.cos;
const PI = Math.PI;

const r5 = (n: number) => Math.round(n * 1e5) / 1e5;
const qDeg = (rx = 0, ry = 0, rz = 0) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * DEG, ry * DEG, rz * DEG, 'YXZ')).normalize();
const qArr = (q: THREE.Quaternion): Quat => [r5(q.x), r5(q.y), r5(q.z), r5(q.w)];
const vArr = (v: THREE.Vector3): Vec3 => [r5(v.x), r5(v.y), r5(v.z)];

function curve(pts: [number, number][]): (u: number) => number {
  return (u) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, x] = pts[i];
      const [b, y] = pts[i + 1];
      if (u <= b) {
        const k = Math.max(0, Math.min(1, (u - a) / Math.max(1e-9, b - a)));
        const s = k * k * k * (k * (6 * k - 15) + 10);
        return x + (y - x) * s;
      }
    }
    return pts[pts.length - 1][1];
  };
}

const HIT = curve([[0, 0], [0.18, -0.52], [0.30, -0.58], [0.44, 1.0], [0.58, 0.94], [0.84, -0.06], [1.0, 0]]);
const HOLD = curve([[0, 0], [0.22, 0.55], [0.40, 1.0], [0.64, 1.0], [0.88, 0.08], [1.0, 0]]);
const S = (u: number, ph = 0) => sin(2 * PI * (u - ph));

type Tier = 'far' | 'base' | 'detail';
interface RigBone { id: string; parent?: string; piv: THREE.Vector3; rot: Vec3 }
interface RigPart { id: string; bone: string; mat: string; c: THREE.Vector3; s: THREE.Vector3; q: THREE.Quaternion; tier: Tier }

class StudioRigBuilder {
  bones = new Map<string, RigBone>();
  parts: RigPart[] = [];
  clips: Record<string, { dur: number; fn: (u: number) => Record<string, number[]>; keys: number }> = {};

  constructor(readonly id: string, readonly displayName: string, readonly scale = 1.0) {
    this.bone('root', undefined, [0, 0, 0]);
  }

  bone(name: string, parent: string | undefined, pivotPx: Vec3, rotDeg: Vec3 = [0, 0, 0]): string {
    this.bones.set(name, { id: name, parent, piv: new THREE.Vector3(...pivotPx), rot: rotDeg });
    return name;
  }

  box(bone: string, mat: string, centerPx: Vec3, sizePx: Vec3, rotDeg: Vec3 = [0, 0, 0], tier: Tier = 'base', qOverride?: THREE.Quaternion): string {
    const b = this.bones.get(bone)!;
    const id = `${bone}_${this.parts.length}`;
    this.parts.push({
      id, bone, mat,
      c: new THREE.Vector3(...centerPx).sub(b.piv),
      s: new THREE.Vector3(...sizePx),
      q: qOverride ? qOverride.clone().normalize() : qDeg(...rotDeg),
      tier,
    });
    return id;
  }

  beam(bone: string, mat: string, aPx: Vec3, bPx: Vec3, w: number, h = w, roll = 0, ext = 0, tier: Tier = 'base'): string {
    const a = new THREE.Vector3(...aPx), b = new THREE.Vector3(...bPx);
    const v = b.clone().sub(a);
    const rx = -Math.atan2(v.y, Math.hypot(v.x, v.z)) / DEG;
    const ry = Math.atan2(v.x, v.z) / DEG;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    return this.box(bone, mat, [mid.x, mid.y, mid.z], [w, h, v.length() + ext], [0, 0, 0], tier, qDeg(rx, ry, roll));
  }

  path(bone: string, mats: string | string[], pts: Vec3[], widths: number[], tier: Tier = 'base'): void {
    for (let i = 0; i < pts.length - 1; i++) {
      const w = widths[Math.min(i, widths.length - 1)];
      const mat = Array.isArray(mats) ? mats[i % mats.length] : mats;
      this.beam(bone, mat, pts[i], pts[i + 1], w, w, 0, w * 0.45, tier);
    }
  }

  eyes(bone: string, x: number, y: number, z: number, w: number, h: number, iris: string, lid: string, ang = 8, yaw = 6): void {
    for (const m of [1, -1]) {
      const rot: Vec3 = [0, m * yaw, m * ang];
      const q = qDeg(...rot);
      const o = new THREE.Vector3(m * x, y, z);
      const pt = (dx: number, dy: number, dz: number): Vec3 => {
        const p = new THREE.Vector3(m * dx, dy, dz).applyQuaternion(q).add(o);
        return [p.x, p.y, p.z];
      };
      this.box(bone, 'black_concrete', pt(0, 0, 0), [w, h, 1.0], rot, 'far');
      this.box(bone, iris, pt(-0.02 * w, -0.08 * h, 0.28), [w * 0.78, h * 0.68, 0.9], rot, 'base');
      this.box(bone, 'black_concrete', pt(-0.06 * w, -0.02 * h, 0.48), [w * 0.38, h * 0.54, 0.7], rot, 'detail');
      this.box(bone, 'white_concrete', pt(0.18 * w, 0.2 * h, 0.58), [w * 0.3, h * 0.24, 0.6], rot, 'base');
      this.box(bone, lid, pt(0.02 * w, 0.54 * h, 0.36), [w * 1.04, h * 0.22, 1.05], rot, 'detail');
    }
  }

  resolveCoplanar(): void {
    for (let pass = 0; pass < 32; pass++) {
      let hits = 0;
      for (const boneId of this.bones.keys()) {
        const group = this.parts.filter((p) => p.bone === boneId);
        for (let i = 0; i < group.length; i++) {
          const a = group[i];
          const ma = new THREE.Matrix4().makeRotationFromQuaternion(a.q).elements;
          const axA = [new THREE.Vector3(ma[0], ma[1], ma[2]), new THREE.Vector3(ma[4], ma[5], ma[6]), new THREE.Vector3(ma[8], ma[9], ma[10])];
          const sa = [a.s.x, a.s.y, a.s.z];
          for (let j = 0; j < i; j++) {
            const b = group[j];
            const d = b.c.clone().sub(a.c);
            if (d.length() > (a.s.length() + b.s.length()) * 0.52) continue;
            const mb = new THREE.Matrix4().makeRotationFromQuaternion(b.q).elements;
            const axB = [new THREE.Vector3(mb[0], mb[1], mb[2]), new THREE.Vector3(mb[4], mb[5], mb[6]), new THREE.Vector3(mb[8], mb[9], mb[10])];
            const sb = [b.s.x, b.s.y, b.s.z];
            let bumped = false;
            for (let ax = 0; ax < 3 && !bumped; ax++) {
              const n = axA[ax];
              let bx = -1, best = 0;
              for (let k = 0; k < 3; k++) {
                const dot = Math.abs(n.dot(axB[k]));
                if (dot > best) { best = dot; bx = k; }
              }
              if (best < 0.9995 || bx < 0) continue;
              for (const sgA of [-1, 1]) {
                for (const sgB of [-1, 1]) {
                  if (Math.abs((n.dot(a.c) + sgA * sa[ax] * 0.5) - (n.dot(b.c) + sgB * sb[bx] * 0.5)) >= 0.04) continue;
                  let overlap = true;
                  for (let k = 0; k < 3; k++) {
                    if (k === ax) continue;
                    const t = axA[k];
                    let spanB = 0;
                    for (let m = 0; m < 3; m++) if (m !== bx) spanB += Math.abs(t.dot(axB[m])) * sb[m] * 0.5;
                    if (Math.abs(t.dot(d)) >= sa[k] * 0.5 + spanB - 0.04) { overlap = false; break; }
                  }
                  if (overlap) {
                    if (ax === 0) a.s.x += 0.08; else if (ax === 1) a.s.y += 0.08; else a.s.z += 0.08;
                    hits++; bumped = true; break;
                  }
                }
                if (bumped) break;
              }
            }
          }
        }
      }
      if (hits === 0) return;
    }
  }

  clip(label: string, dur: number, fn: (u: number) => Record<string, number[]>, keys = 32): void {
    this.clips[label] = { dur, fn, keys };
  }

  build(): GeneratedBundle {
    this.resolveCoplanar();
    const k = this.scale * PX;
    const shortId = this.id.includes(':') ? this.id.split(':')[1] : this.id;
    const ns = this.id.includes(':') ? this.id.split(':')[0] : 'is7mc';

    const bones = [...this.bones.values()].map((b) => {
      const pp = b.parent ? this.bones.get(b.parent)!.piv : new THREE.Vector3();
      return {
        id: b.id,
        ...(b.parent ? { parent: b.parent } : {}),
        pivot: vArr(b.piv.clone().sub(pp).multiplyScalar(k)),
        rotation: qArr(qDeg(...b.rot)),
        scale: [1, 1, 1] as Vec3,
      };
    });

    const parts = this.parts.map((p) => ({
      id: p.id,
      bone: p.bone,
      type: 'block' as const,
      blockState: p.mat.includes(':') ? p.mat : `minecraft:${p.mat}`,
      translation: vArr(p.c.clone().multiplyScalar(k)),
      rotation: qArr(p.q),
      scale: vArr(p.s.clone().multiplyScalar(k)),
      origin: 'center' as const,
      lodGroup: p.tier === 'detail' ? 'detail' : 'base',
      ...(p.tier === 'far' ? { far: true } : {}),
    }));

    const clips: GeneratedBundle['clips'] = {};
    for (const label of ['idle', 'glide', 'roar']) {
      const def = this.clips[label];
      if (!def) continue;
      const frames: Record<string, number[]>[] = [];
      for (let i = 0; i <= def.keys; i++) frames.push(def.fn(i / def.keys));
      frames[def.keys] = frames[0];
      const tracks: GeneratedBundle['clips'][string]['tracks'] = [];
      for (const b of this.bones.values()) {
        if (!frames.some((f) => f[b.id])) continue;
        const restQ = qDeg(...b.rot);
        const pp = b.parent ? this.bones.get(b.parent)!.piv : new THREE.Vector3();
        const basePos = b.piv.clone().sub(pp).multiplyScalar(k);
        const vals = frames.map((f) => {
          const v = f[b.id] ?? [];
          return [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0, v[4] ?? 0, v[5] ?? 0];
        });
        if (vals.some((v) => Math.abs(v[0]) > 1e-6 || Math.abs(v[1]) > 1e-6 || Math.abs(v[2]) > 1e-6)) {
          tracks.push({
            bone: b.id,
            channel: 'ROTATION',
            keys: vals.map((v, i) => ({
              t: Math.round((def.dur * i / def.keys) * 1e4) / 1e4,
              value: qArr(restQ.clone().multiply(qDeg(v[0], v[1], v[2]))),
            })),
          });
        }
        if (vals.some((v) => Math.abs(v[3]) > 1e-6 || Math.abs(v[4]) > 1e-6 || Math.abs(v[5]) > 1e-6)) {
          tracks.push({
            bone: b.id,
            channel: 'TRANSLATION',
            interpolation: 'CATMULLROM',
            keys: vals.map((v, i) => ({
              t: Math.round((def.dur * i / def.keys) * 1e4) / 1e4,
              value: [r5(basePos.x + v[3] * k), r5(basePos.y + v[4] * k), r5(basePos.z + v[5] * k)] as Vec3,
            })),
          });
        }
      }
      const cid = `${ns}:${shortId}_${label}`;
      clips[cid] = {
        schemaVersion: 1,
        id: cid,
        durationSeconds: def.dur,
        loop: label !== 'roar',
        tracks,
        events: label === 'roar' ? [{ t: Math.round(def.dur * 0.44 * 1e4) / 1e4, name: 'impact' }] : [],
      };
    }

    return {
      model: {
        schemaVersion: 1,
        id: this.id,
        displayName: this.displayName,
        units: 'block',
        basis: 'engine_y_up_z_forward',
        bones,
        parts,
        animations: Object.keys(clips),
      },
      clips,
    };
  }
}

function addLegs(r: StudioRigBuilder, pal: GeneratorPalette, yTop: number, xOff: number, zFore: number, zHind: number, w: number): void {
  for (const [n, x, z] of [['fore', xOff, zFore], ['hind', xOff, zHind]] as [string, number, number][]) {
    const hind = n === 'hind';
    for (const [m, t] of [[1, 'l'], [-1, 'r']] as [number, string][]) {
      const u = r.bone(`${n}_${t}`, 'body', [m * x, yTop, z]);
      const knee = yTop * 0.48;
      r.box(u, pal.secondary, [m * (x + 0.15), yTop + 0.1, z + (hind ? 0.25 : 0)], [w * 1.15, w * 1.7, w * 1.6], [hind ? 12 : -4, 0, 0], 'base');
      r.beam(u, pal.main, [m * x, yTop + 0.5, z], [m * x, knee - 0.3, z + (hind ? -0.8 : 0.2)], w * 1.08, w * 1.12, 0, 0.3, 'far');
      const l = r.bone(`${n}_${t}_low`, u, [m * x, knee, z + (hind ? -0.75 : 0.2)]);
      r.beam(l, pal.secondary, [m * x, knee + 0.5, z + (hind ? -0.75 : 0.2)], [m * x, 0.9, z + (hind ? -0.25 : 0.1)], w * 0.84, w * 0.88, 0, 0.3, 'far');
      const zz = z + (hind ? 0.2 : 0.5);
      r.box(l, pal.dark, [m * x, 0.78, zz], [w * 1.15, 1.5, w * 1.42], [0, 0, 0], 'far');
      for (const i of [-1, 0, 1]) {
        r.box(l, pal.claw, [m * x + i * w * 0.32, 0.46, zz + w * 0.72], [w * 0.22, 0.68, 0.55], [14, 0, 0], 'detail');
      }
    }
  }
}

function addWings(r: StudioRigBuilder, pal: GeneratorPalette, parent: string, x: number, y: number, z: number, span = 1.0): void {
  const s1 = 6.2 * span, s2 = 6.4 * span, s3 = 3.8 * span;
  for (const [m, t] of [[1, 'l'], [-1, 'r']] as [number, string][]) {
    const a = r.bone(`wing_${t}`, parent, [m * x, y, z], [0, m * -10, m * 36]);
    const b = r.bone(`wing_${t}2`, a, [m * (x + s1), y, z], [0, m * 8, m * -12]);
    const c = r.bone(`wing_${t}3`, b, [m * (x + s1 + s2), y, z - 0.6], [0, m * 14, m * -10]);
    r.beam(a, pal.trim, [m * (x - 0.4), y, z + 0.2], [m * (x + s1 + 0.3), y, z], 1.5, 1.4, 0, 0.4, 'far');
    r.beam(b, pal.trim, [m * (x + s1 - 0.3), y, z], [m * (x + s1 + s2 + 0.3), y, z - 0.6], 1.25, 1.2, 0, 0.4, 'far');
    r.beam(c, pal.trim, [m * (x + s1 + s2 - 0.2), y, z - 0.6], [m * (x + s1 + s2 + s3), y, z - 1.5], 0.95, 0.95, 0, 0.3, 'base');
    r.box(a, pal.main, [m * (x + s1 * 0.5), y - 0.15, z - 3.2 * span], [s1 + 0.9, 0.58, 6.4 * span], [0, 0, 0], 'far');
    r.box(b, pal.secondary, [m * (x + s1 + s2 * 0.5), y - 0.18, z - 3.4 * span], [s2 + 0.8, 0.52, 6.8 * span], [0, 0, 0], 'far');
    r.box(c, pal.accent, [m * (x + s1 + s2 + s3 * 0.45), y - 0.2, z - 2.9 * span], [s3 + 0.6, 0.48, 5.2 * span], [0, m * -10, 0], 'base');
    for (const [bn, ox, fl] of [[a, x + s1 * 0.38, 6.3 * span], [a, x + s1 * 0.88, 6.8 * span], [b, x + s1 + s2 * 0.45, 6.9 * span], [b, x + s1 + s2 * 0.92, 6.4 * span], [c, x + s1 + s2 + s3 * 0.65, 5.1 * span]] as [string, number, number][]) {
      r.box(bn, pal.dark, [m * ox, y + 0.05, z - fl * 0.50], [0.78, 0.72, fl], [0, m * 4, 0], 'detail');
      r.box(bn, pal.emissive, [m * ox, y + 0.02, z - fl - 0.10], [1.08, 0.62, 1.25], [0, 45, 0], 'detail');
    }
  }
}

export function generateStudioCreature(archetype: GeneratorArchetype, paletteKey: string): GeneratedBundle {
  const pal = GENERATOR_PALETTES[paletteKey] ?? GENERATOR_PALETTES.astral_gold;
  const id = `studio:${archetype}_${paletteKey}`;
  const labelMap: Record<GeneratorArchetype, string> = {
    noble_beast: 'Astral Kirin',
    winged_raptor: 'Obsidian Wyvern',
    quadruped_fox: 'Spirit Fox',
  };
  const r = new StudioRigBuilder(id, `${pal.label} ${labelMap[archetype]}`, 1.0);

  if (archetype === 'quadruped_fox') {
    r.bone('body', 'root', [0, 8.5, 0]);
    r.box('body', pal.main, [0, 9.2, 3.2], [7.4, 7.0, 6.4], [0, 0, 0], 'far');
    r.box('body', pal.secondary, [0, 8.9, -1.0], [6.4, 6.2, 5.5], [0, 0, 0], 'far');
    r.box('body', pal.main, [0, 9.0, -4.2], [7.0, 6.4, 4.6], [0, 0, 0], 'far');
    r.box('body', pal.belly, [0, 9.4, 6.3], [6.2, 6.0, 2.2], [-14, 0, 0], 'base');
    r.box('body', pal.emissive, [0, 9.6, 7.7], [1.9, 1.9, 1.0], [0, 0, 45], 'base');
    addLegs(r, pal, 7.6, 2.35, 4.0, -4.0, 2.4);
    const H = r.bone('head', 'body', [0, 12.6, 5.4], [3, 0, 0]);
    r.box(H, pal.main, [0, 16.6, 8.0], [10.4, 8.2, 7.6], [0, 0, 0], 'far');
    r.box(H, pal.belly, [0, 13.9, 12.6], [4.5, 2.9, 3.8], [0, 0, 0], 'far');
    r.box(H, 'black_concrete', [0, 15.4, 14.3], [1.5, 1.1, 0.9], [0, 0, 0], 'base');
    const J = r.bone('jaw', H, [0, 12.7, 10.6]);
    r.box(J, pal.belly, [0, 12.2, 12.1], [3.5, 1.0, 3.2], [0, 0, 0], 'base');
    r.eyes(H, 3.25, 16.6, 11.5, 2.6, 3.3, pal.eye, pal.dark, 8, 4);
    for (const [m, t] of [[1, 'l'], [-1, 'r']] as [number, string][]) {
      const E = r.bone(`ear_${t}`, H, [m * 3.3, 20.2, 7.4], [-6, m * -14, m * -18]);
      r.box(E, pal.main, [m * 3.4, 22.8, 7.4], [4.2, 5.2, 1.9], [0, 0, 0], 'far');
      r.box(E, pal.dark, [m * 3.4, 26.2, 7.3], [2.4, 3.0, 1.5], [0, 0, 0], 'base');
      r.box(E, pal.accent, [m * 3.4, 23.0, 8.2], [2.4, 4.0, 0.7], [0, 0, 0], 'detail');
    }
    const t1 = r.bone('tail', 'body', [0, 10.4, -5.8], [-54, 0, 0]);
    const t2 = r.bone('tail_b', t1, [0, 16.4, -5.8], [22, 0, 0]);
    const t3 = r.bone('tail_c', t2, [0, 22.0, -5.8], [18, 0, 0]);
    r.box(t1, pal.secondary, [0, 13.2, -5.8], [3.4, 6.8, 3.2], [0, 0, 0], 'far');
    r.box(t2, pal.main, [0, 19.0, -5.8], [5.4, 7.0, 4.9], [0, 0, 0], 'far');
    r.box(t3, pal.emissive, [0, 25.0, -5.8], [3.6, 5.0, 3.4], [0, 0, 0], 'base');
    const legs = ['fore_l', 'fore_r', 'hind_l', 'hind_r'];
    const anim = (mode: string) => (u: number) => {
      const h = mode === 'roar' ? HIT(u) : 0, k = mode === 'roar' ? HOLD(u) : 1;
      const o: Record<string, number[]> = {
        root: [0, 0, 0, 0, mode === 'roar' ? 2.5 * Math.max(0, h) : 0.6 * S(u), 4.5 * h],
        body: [mode === 'roar' ? -15 * h : 4.2 * S(u, 0.1), 0, 1.8 * S(u)],
        head: [mode === 'roar' ? -18 * h + 11 * k : -4 * S(u, 0.16), 10 * S(u, 0.3) * (mode === 'idle' ? 1 : 0.25), 4 * S(u, 0.22)],
        jaw: [mode === 'roar' ? 34 * k : 3 + 2.2 * S(u, 0.35), 0, 0],
      };
      for (const l of legs) {
        const ph = (l === 'fore_l' || l === 'hind_r') ? 0 : 0.5;
        o[l] = mode === 'glide' ? [36 * S(u, ph), 0, 0] : mode === 'roar' ? [(l.startsWith('fore') ? -52 : 34) * h, 0, 0] : [-2 * S(u), 0, 0];
        o[`${l}_low`] = mode === 'glide' ? [26 * (1 + S(u, ph - 0.25)), 0, 0] : [14 * Math.max(0, h) + 0.8 * S(u), 0, 0];
      }
      for (const [m, t] of [[1, 'l'], [-1, 'r']] as [number, string][]) o[`ear_${t}`] = [mode === 'roar' ? -24 * k : -6 * S(u, 0.4), 0, m * 8 * S(u, 0.12)];
      for (const [i, tb] of [[0, 'tail'], [1, 'tail_b'], [2, 'tail_c']] as [number, string][]) {
        o[tb] = [mode === 'roar' ? -18 * h : 7 * S(u, 0.12 * i), 14 * S(u, 0.1 * i) * k, 6 * S(u, 0.12 * i)];
      }
      return o;
    };
    r.clip('idle', 3.0, anim('idle'), 32);
    r.clip('glide', 1.15, anim('glide'), 32);
    r.clip('roar', 1.4, anim('roar'), 32);
    return r.build();
  }

  if (archetype === 'winged_raptor') {
    r.bone('body', 'root', [0, 14, 0]);
    r.box('body', pal.main, [0, 14.2, 1.4], [7.6, 6.8, 8.2], [-14, 0, 0], 'far');
    r.box('body', pal.secondary, [0, 14.4, -4.0], [6.2, 5.4, 5.8], [-8, 0, 0], 'far');
    r.box('body', pal.emissive, [0, 13.4, 6.0], [2.8, 2.8, 1.2], [-18, 0, 45], 'base');
    for (const [z, h] of [[2.8, 4.4], [-0.4, 4.8], [-3.6, 4.0]]) {
      r.box('body', pal.accent, [0, 18.2 + h * 0.3, z], [1.4, h, 2.1], [-30, 0, 0], 'base');
    }
    addWings(r, pal, 'body', 3.4, 16.6, 1.4, 1.05);
    for (const [m, t] of [[1, 'l'], [-1, 'r']] as [number, string][]) {
      const l = r.bone(`leg_${t}`, 'body', [m * 2.2, 11.2, -0.6], [-12, 0, 0]);
      r.box(l, pal.main, [m * 2.2, 10.2, -0.6], [3.0, 3.8, 3.4], [0, 0, 0], 'far');
      r.box(l, pal.dark, [m * 2.2, 7.6, -0.6], [1.5, 3.8, 1.5], [0, 0, 0], 'far');
      r.box(l, pal.trim, [m * 2.2, 5.8, 0.1], [2.6, 1.1, 3.0], [0, 0, 0], 'base');
    }
    const N = r.bone('neck', 'body', [0, 16.4, 4.4]);
    r.beam(N, pal.main, [0, 15.6, 3.8], [0, 20.8, 6.8], 4.8, 4.8, 0, 1.2, 'far');
    const H = r.bone('head', N, [0, 20.4, 6.4]);
    r.box(H, pal.main, [0, 22.8, 8.8], [7.8, 6.2, 6.6], [0, 0, 0], 'far');
    r.box(H, pal.main, [0, 22.0, 13.0], [4.8, 3.0, 4.6], [0, 0, 0], 'far');
    const J = r.bone('jaw', H, [0, 20.2, 9.8]);
    r.box(J, pal.belly, [0, 19.8, 12.6], [4.2, 1.3, 4.8], [0, 0, 0], 'base');
    r.eyes(H, 2.55, 23.8, 12.0, 2.3, 2.5, pal.eye, pal.trim, 14, 10);
    for (const m of [1, -1]) {
      r.path(H, [pal.dark, pal.trim, pal.emissive], [[m * 2.5, 25.6, 7.8], [m * 4.2, 28.4, 5.2], [m * 4.5, 30.6, 1.6], [m * 3.4, 32.0, -1.6]], [1.8, 1.45, 1.0], 'base');
    }
    const pts: Vec3[] = [[0, 14.4, -6.2], [0, 13.8, -10.4], [0, 13.8, -14.4], [0, 14.8, -18.2], [0, 16.4, -21.4]];
    const tNames = ['t0', 't1', 't2', 't3'];
    for (let i = 0; i < 4; i++) {
      r.bone(tNames[i], i === 0 ? 'body' : tNames[i - 1], pts[i]);
      r.beam(tNames[i], i % 2 === 0 ? pal.main : pal.secondary, pts[i], pts[i + 1], 4.6 - 0.8 * i, 4.2 - 0.7 * i, 0, 1.2, i < 3 ? 'far' : 'base');
    }
    const anim = (mode: string) => (u: number) => {
      const h = mode === 'roar' ? HIT(u) : 0, k = mode === 'roar' ? HOLD(u) : 1;
      const wa = mode === 'idle' ? 20 : mode === 'glide' ? 34 : 0;
      const o: Record<string, number[]> = {
        root: [0, 0, 0, 0, mode === 'roar' ? 2.4 * k : -1.3 * S(u, -0.02), 5.2 * h],
        body: [mode === 'roar' ? -24 * k + 34 * Math.max(0, h) : 3.2 * S(u, 0.1), 0, 1.8 * S(u)],
        neck: [mode === 'roar' ? -12 * k + 26 * Math.max(0, h) : 4.2 * S(u, 0.12), 5.5 * S(u, 0.2), 0],
        head: [mode === 'roar' ? 12 * k - 24 * Math.max(0, h) : -4 * S(u, 0.2), 9 * S(u, 0.26) * (mode === 'idle' ? 1 : 0.25), 3 * S(u, 0.15)],
        jaw: [mode === 'roar' ? 36 * k : 3.2 + 2.4 * S(u, 0.3), 0, 0],
      };
      for (const [m, t] of [[1, 'l'], [-1, 'r']] as [number, string][]) {
        o[`wing_${t}`] = [-wa * 0.18 * S(u, 0.25), -m * 16 * Math.max(0, h), m * (wa * S(u) - 46 * h)];
        o[`wing_${t}2`] = [0, 0, m * (wa * 0.65 * S(u, 0.13) - 24 * h)];
        o[`wing_${t}3`] = [0, 0, m * (wa * 0.74 * S(u, 0.23) - 20 * h)];
        o[`leg_${t}`] = [mode === 'roar' ? -50 * k : (mode === 'glide' ? 30 + 5 * S(u, 0.3) : 6 * S(u, 0.25)), 0, 0];
      }
      for (let i = 0; i < 4; i++) o[tNames[i]] = [6 * S(u, 0.12 * i + 0.2) * k, 13 * S(u, 0.12 * i) * k, 0];
      return o;
    };
    r.clip('idle', 3.2, anim('idle'), 32);
    r.clip('glide', 1.25, anim('glide'), 32);
    r.clip('roar', 1.4, anim('roar'), 32);
    return r.build();
  }

  // Default: noble_beast (Astral Kirin)
  r.bone('body', 'root', [0, 12, 0]);
  r.box('body', pal.main, [0, 12.5, 3.0], [6.6, 6.4, 5.8], [0, 0, 0], 'far');
  r.box('body', pal.secondary, [0, 12.6, -1.2], [5.6, 5.4, 5.4], [0, 0, 0], 'far');
  r.box('body', pal.main, [0, 12.8, -4.4], [6.2, 5.9, 4.8], [0, 0, 0], 'far');
  r.box('body', pal.trim, [0, 15.8, -0.4], [3.6, 1.1, 9.6], [-4, 0, 0], 'base');
  r.box('body', pal.emissive, [0, 12.8, 6.3], [2.4, 2.4, 1.1], [0, 0, 45], 'base');
  addLegs(r, pal, 11.0, 2.15, 3.8, -4.4, 2.0);
  addWings(r, pal, 'body', 2.8, 15.0, 1.6, 0.92);
  const N = r.bone('neck', 'body', [0, 13.8, 4.6]);
  r.beam(N, pal.main, [0, 12.8, 4.2], [0, 18.2, 6.5], 4.2, 4.4, 0, 1.0, 'far');
  r.beam(N, pal.secondary, [0, 17.2, 6.2], [0, 21.2, 7.3], 3.7, 3.9, 0, 0.8, 'far');
  const H = r.bone('head', N, [0, 20.6, 6.9], [4, 0, 0]);
  r.box(H, pal.main, [0, 22.6, 8.3], [6.8, 6.0, 6.2], [0, 0, 0], 'far');
  r.box(H, pal.secondary, [0, 21.8, 11.7], [3.8, 3.6, 3.2], [0, 0, 0], 'far');
  const J = r.bone('jaw', H, [0, 20.1, 10.6]);
  r.box(J, pal.belly, [0, 19.8, 12.6], [3.0, 0.95, 3.5], [0, 0, 0], 'base');
  r.eyes(H, 2.72, 23.2, 11.2, 2.2, 2.8, pal.eye, pal.trim, 4, 16);
  for (const [m, t] of [[1, 'l'], [-1, 'r']] as [number, string][]) {
    r.path(H, [pal.trim, pal.trim, pal.emissive], [[m * 1.6, 25.6, 7.6], [m * 3.1, 28.2, 6.2], [m * 4.9, 30.6, 6.5], [m * 4.7, 35.8, 9.6]], [1.3, 1.15, 0.85], 'base');
    const E = r.bone(`ear_${t}`, H, [m * 3.1, 24.4, 6.7], [-10, m * -18, m * -54]);
    r.box(E, pal.main, [m * 3.1, 26.3, 6.7], [2.1, 4.0, 1.3], [0, 0, 0], 'base');
  }
  const t1 = r.bone('tail', 'body', [0, 14.4, -6.4], [-62, 0, 0]);
  const t2 = r.bone('tail_b', t1, [0, 19.2, -6.4], [-10, 0, 0]);
  const t3 = r.bone('tail_c', t2, [0, 24.0, -6.4], [24, 0, 0]);
  r.box(t1, pal.secondary, [0, 16.8, -6.4], [2.2, 5.6, 2.2], [0, 0, 0], 'far');
  r.box(t2, pal.accent, [0, 21.4, -6.4], [3.2, 5.4, 3.0], [0, 0, 0], 'base');
  r.box(t3, pal.emissive, [0, 26.2, -6.4], [2.6, 5.0, 2.4], [0, 0, 0], 'base');
  r.beam('body', pal.trim, [0, 15.6, -1.6], [0, 20.5, -2.2], 1.15, 1.15, 0, 0.5, 'base');
  const halo = r.bone('halo', 'body', [0, 20.5, -2.2], [-14, 0, 0]);
  r.box(halo, pal.emissive, [0, 20.5, -2.2], [1.9, 1.9, 1.1], [0, 0, 45], 'base');
  const haloR = 5.4;
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4, na = (PI * (i + 1)) / 4;
    const pA: Vec3 = [haloR * sin(a), 20.5 + haloR * cos(a), -2.2];
    const pB: Vec3 = [haloR * sin(na), 20.5 + haloR * cos(na), -2.2];
    r.beam(halo, pal.trim, pA, pB, 0.78, 0.78, 4, 0.72, 'base');
    if (i % 2 === 0) {
      r.beam(halo, pal.trim, [0, 20.5, -2.2], pA, 0.76, 0.76, 3, 0.85, 'base');
      r.box(halo, pal.emissive, [pA[0] * 1.01, 20.5 + (pA[1] - 20.5) * 1.01, -2.2], [1.45, 1.45, 0.92], [3, 0, 45 - a / DEG], 'base');
    } else {
      r.box(halo, pal.accent, [pA[0] * 1.01, 20.5 + (pA[1] - 20.5) * 1.01, -2.2], [1.05, 1.05, 0.78], [3, 0, 45 - a / DEG], 'detail');
    }
  }
  const legs = ['fore_l', 'fore_r', 'hind_l', 'hind_r'];
  const anim = (mode: string) => (u: number) => {
    const h = mode === 'roar' ? HIT(u) : 0, k = mode === 'roar' ? HOLD(u) : 1;
    const wa = mode === 'idle' ? 16 : mode === 'glide' ? 30 : 0;
    const o: Record<string, number[]> = {
      root: [0, 0, 0, 0, mode === 'roar' ? 2.8 * Math.max(0, h) : 0.6 * S(u), 4.6 * h],
      body: [mode === 'roar' ? -16 * h : 3.4 * S(u, 0.1), 0, 1.6 * S(u)],
      neck: [mode === 'roar' ? -12 * h + 8 * k : 3.6 * S(u, 0.1), 4.5 * S(u, 0.22), 0],
      head: [mode === 'roar' ? -16 * h + 12 * k : -3.4 * S(u, 0.18), 9 * S(u, 0.28) * (mode === 'idle' ? 1 : 0.25), 3 * S(u, 0.2)],
      jaw: [mode === 'roar' ? 34 * k : 2.8 + 2.2 * S(u, 0.35), 0, 0],
      halo: [0, 0, mode === 'roar' ? -360 * curve([[0, 0], [1, 1]])(u) : -360 * u],
    };
    for (const l of legs) {
      const ph = (l === 'fore_l' || l === 'hind_r') ? 0 : 0.5;
      o[l] = mode === 'glide' ? [34 * S(u, ph), 0, 0] : mode === 'roar' ? [(l.startsWith('fore') ? -52 : 34) * h, 0, 0] : [-2.2 * S(u), 0, 0];
      o[`${l}_low`] = mode === 'glide' ? [24 * (1 + S(u, ph - 0.25)), 0, 0] : [14 * Math.max(0, h) + 0.8 * S(u), 0, 0];
    }
    for (const [m, t] of [[1, 'l'], [-1, 'r']] as [number, string][]) {
      o[`wing_${t}`] = [-wa * 0.14 * S(u, 0.25), -m * 14 * Math.max(0, h), m * (wa * S(u) - 42 * h)];
      o[`wing_${t}2`] = [0, 0, m * (wa * 0.62 * S(u, 0.14) - 22 * h)];
      o[`wing_${t}3`] = [0, 0, m * (wa * 0.72 * S(u, 0.24) - 18 * h)];
      o[`ear_${t}`] = [mode === 'roar' ? -24 * k : -5 * S(u, 0.35), 0, m * 7 * S(u, 0.12)];
    }
    for (const [i, tb] of [[0, 'tail'], [1, 'tail_b'], [2, 'tail_c']] as [number, string][]) {
      o[tb] = [mode === 'roar' ? -18 * h : 8 * S(u, 0.12 * i), 13 * S(u, 0.1 * i) * k, 5 * S(u, 0.14 * i)];
    }
    return o;
  };
  r.clip('idle', 3.4, anim('idle'), 32);
  r.clip('glide', 1.25, anim('glide'), 32);
  r.clip('roar', 1.45, anim('roar'), 32);
  return r.build();
}
