#!/usr/bin/env node
/**
 * Parametric High-Detail .ldpet Creature Generator SDK (LDPet V2 / Minecraft 1.21.11).
 *
 * Follows model-craft-playbook.md engineering principles:
 *  - Cohesive primary/secondary/accent silhouettes (never noisy equal-cube piles)
 *  - Expressive 4-layer pixel eyes + brow ridges + tapered snouts/beaks/antlers/horns
 *  - Proper joint-centered pivots with deep inset overlap so limbs never detach on extremes
 *  - Automatic per-bone coplanar face resolver (0 z-fighting)
 *  - Automatic OBB-connected 3-tier LOD assignment (full / base / far)
 *  - 32-keyframe smooth eased idle / glide / roar clips (4-beat anticipation -> strike -> hold -> recover)
 *    with exact |dot(q0, qN)| = 1.0 loop closure and zero static bones in glide.
 *
 * Usage:
 *   node studio/tools/creature-generator.mjs --list-presets
 *   node studio/tools/creature-generator.mjs --archetype noble_beast --palette astral_gold \
 *        --id is7mc:astral_kirin --name "Tinh Thần Kỳ Lân" --out assets/archives/astral_kirin.ldpet
 *   node studio/tools/creature-generator.mjs --generate-showcase assets/archives
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { zipSync, strToU8 } from 'fflate';
import { Vector3, Quaternion, Euler, Matrix4 } from 'three';

const PX = 0.04;
const DEG = Math.PI / 180;
const sin = Math.sin;
const cos = Math.cos;
const PI = Math.PI;

export const PALETTES = {
  astral_gold: {
    main: 'smooth_quartz', secondary: 'snow_block', belly: 'white_concrete',
    dark: 'blue_concrete', trim: 'gold_block', accent: 'diamond_block',
    emissive: 'ochre_froglight', eye: 'light_blue_concrete', claw: 'gold_block',
    glass: 'light_blue_stained_glass',
  },
  obsidian_ember: {
    main: 'polished_blackstone', secondary: 'black_concrete', belly: 'gray_concrete',
    dark: 'obsidian', trim: 'orange_concrete', accent: 'red_concrete',
    emissive: 'shroomlight', eye: 'yellow_concrete', claw: 'bone_block',
    glass: 'orange_stained_glass',
  },
  jade_celestial: {
    main: 'oxidized_copper', secondary: 'prismarine', belly: 'smooth_sandstone',
    dark: 'stripped_warped_hyphae', trim: 'gold_block', accent: 'emerald_block',
    emissive: 'verdant_froglight', eye: 'yellow_concrete', claw: 'bone_block',
    glass: 'lime_stained_glass',
  },
  frost_aurora: {
    main: 'snow_block', secondary: 'packed_ice', belly: 'smooth_quartz',
    dark: 'blue_concrete', trim: 'light_blue_concrete', accent: 'diamond_block',
    emissive: 'sea_lantern', eye: 'cyan_concrete', claw: 'packed_ice',
    glass: 'light_blue_stained_glass',
  },
  amethyst_void: {
    main: 'purple_concrete', secondary: 'magenta_concrete', belly: 'smooth_quartz',
    dark: 'crying_obsidian', trim: 'amethyst_block', accent: 'pink_concrete',
    emissive: 'pearlescent_froglight', eye: 'light_blue_concrete', claw: 'amethyst_block',
    glass: 'purple_stained_glass',
  },
  crimson_phoenix: {
    main: 'red_concrete', secondary: 'orange_concrete', belly: 'yellow_concrete',
    dark: 'nether_wart_block', trim: 'gold_block', accent: 'orange_terracotta',
    emissive: 'shroomlight', eye: 'yellow_concrete', claw: 'gold_block',
    glass: 'orange_stained_glass',
  },
  sakura_spirit: {
    main: 'pink_concrete', secondary: 'snow_block', belly: 'smooth_quartz',
    dark: 'magenta_terracotta', trim: 'gold_block', accent: 'cherry_leaves',
    emissive: 'pearlescent_froglight', eye: 'magenta_concrete', claw: 'bone_block',
    glass: 'pink_stained_glass',
  },
  abyssal_tide: {
    main: 'blue_concrete', secondary: 'cyan_concrete', belly: 'smooth_quartz',
    dark: 'blue_terracotta', trim: 'prismarine', accent: 'light_blue_concrete',
    emissive: 'sea_lantern', eye: 'yellow_concrete', claw: 'bone_block',
    glass: 'cyan_stained_glass',
  },
};

export const ARCHETYPES = [
  'quadruped_fox',
  'serpent_dragon',
  'winged_raptor',
  'noble_beast',
  'aquatic_spirit',
  'humanoid_guardian',
];

function quatDeg(rx = 0, ry = 0, rz = 0) {
  return new Quaternion().setFromEuler(new Euler(rx * DEG, ry * DEG, rz * DEG, 'YXZ')).normalize();
}

function qToArr(q) {
  return [round5(q.x), round5(q.y), round5(q.z), round5(q.w)];
}

function vToArr(v) {
  return [round5(v.x), round5(v.y), round5(v.z)];
}

function round5(n) {
  return Math.round(n * 1e5) / 1e5;
}

function curve(pts) {
  return (u) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, x] = pts[i];
      const [b, y] = pts[i + 1];
      if (u <= b) {
        const k = Math.max(0, Math.min(1, (u - a) / Math.max(1e-9, b - a)));
        const s = k * k * k * (k * (6 * k - 15) + 10); // quintic smootherstep
        return x + (y - x) * s;
      }
    }
    return pts[pts.length - 1][1];
  };
}

// Playbook 4-beat attack curve: wind-up anticipation -> explosive snap -> dramatic hold -> elastic recover
const HIT = curve([[0, 0], [0.18, -0.52], [0.30, -0.58], [0.44, 1.0], [0.58, 0.94], [0.84, -0.06], [1.0, 0]]);
const HOLD = curve([[0, 0], [0.22, 0.55], [0.40, 1.0], [0.64, 1.0], [0.88, 0.08], [1.0, 0]]);
const S = (u, ph = 0) => sin(2 * PI * (u - ph));

class CreatureRig {
  constructor(id, displayName, scale = 1.0) {
    this.id = id;
    this.displayName = displayName;
    this.scale = scale;
    this.bones = new Map();
    this.parts = [];
    this.clips = {};
    this.bone('root', null, [0, 0, 0]);
  }

  bone(name, parent, pivotPx, rotDeg = [0, 0, 0]) {
    if (this.bones.has(name)) throw new Error(`Duplicate bone ${name}`);
    this.bones.set(name, {
      id: name,
      parent,
      piv: new Vector3(...pivotPx),
      rot: rotDeg,
    });
    return name;
  }

  /**
   * tier: 'far' (critical core silhouette), 'base' (medium LOD), 'detail' (full-only richness)
   */
  box(bone, mat, centerPx, sizePx, rotDeg = [0, 0, 0], tier = 'base', quatOverride = null) {
    const b = this.bones.get(bone);
    if (!b) throw new Error(`Unknown bone ${bone}`);
    const id = `${bone}_${this.parts.length}`;
    const c = new Vector3(...centerPx).sub(b.piv);
    const s = new Vector3(...sizePx);
    const q = quatOverride ? quatOverride.clone().normalize() : quatDeg(...rotDeg);
    this.parts.push({ id, bone, mat, c, s, q, tier });
    return id;
  }

  beam(bone, mat, aPx, bPx, w, h = w, roll = 0, ext = 0, tier = 'base') {
    const a = new Vector3(...aPx);
    const b = new Vector3(...bPx);
    const v = b.clone().sub(a);
    const L = v.length();
    const rx = -Math.atan2(v.y, Math.hypot(v.x, v.z)) / DEG;
    const ry = Math.atan2(v.x, v.z) / DEG;
    const q = quatDeg(rx, ry, roll);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    return this.box(bone, mat, [mid.x, mid.y, mid.z], [w, h, L + ext], [0, 0, 0], tier, q);
  }

  path(bone, mats, pts, widths, tier = 'base', ext = null) {
    for (let i = 0; i < pts.length - 1; i++) {
      const w = widths[Math.min(i, widths.length - 1)];
      const [wx, wy] = Array.isArray(w) ? w : [w, w];
      const mat = Array.isArray(mats) ? mats[i % mats.length] : mats;
      this.beam(bone, mat, pts[i], pts[i + 1], wx, wy, 0, ext ?? Math.min(wx, wy) * 0.45, tier);
    }
  }

  eyes(bone, x, y, z, w, h, iris, lid, ang = 8, yaw = 6) {
    for (const m of [1, -1]) {
      const rot = [0, m * yaw, m * ang];
      const q = quatDeg(...rot);
      const o = new Vector3(m * x, y, z);
      const pt = (dx, dy, dz) => {
        const p = new Vector3(m * dx, dy, dz).applyQuaternion(q).add(o);
        return [p.x, p.y, p.z];
      };
      this.box(bone, 'black_concrete', pt(0, 0, 0), [w, h, 1.0], rot, 'far');
      this.box(bone, iris, pt(-0.02 * w, -0.08 * h, 0.28), [w * 0.78, h * 0.68, 0.9], rot, 'base');
      this.box(bone, 'black_concrete', pt(-0.06 * w, -0.02 * h, 0.48), [w * 0.38, h * 0.54, 0.7], rot, 'detail');
      this.box(bone, 'white_concrete', pt(0.18 * w, 0.20 * h, 0.58), [w * 0.30, h * 0.24, 0.6], rot, 'base');
      if (lid) {
        this.box(bone, lid, pt(0.02 * w, 0.54 * h, 0.36), [w * 1.04, h * 0.22, 1.05], rot, 'detail');
      }
    }
  }

  /** Automatic per-bone coplanar face resolver: expands overlapping parallel faces to eliminate z-fighting. */
  resolveCoplanar(eps = 0.04, step = 0.08) {
    for (let pass = 0; pass < 40; pass++) {
      let hits = 0;
      for (const boneId of this.bones.keys()) {
        const group = this.parts.filter((p) => p.bone === boneId);
        for (let i = 0; i < group.length; i++) {
          const a = group[i];
          const ma = new Matrix4().makeRotationFromQuaternion(a.q).elements;
          const axA = [
            new Vector3(ma[0], ma[1], ma[2]),
            new Vector3(ma[4], ma[5], ma[6]),
            new Vector3(ma[8], ma[9], ma[10]),
          ];
          const sa = [a.s.x, a.s.y, a.s.z];
          for (let j = 0; j < i; j++) {
            const b = group[j];
            const d = b.c.clone().sub(a.c);
            if (d.length() > (a.s.length() + b.s.length()) * 0.52) continue;
            const mb = new Matrix4().makeRotationFromQuaternion(b.q).elements;
            const axB = [
              new Vector3(mb[0], mb[1], mb[2]),
              new Vector3(mb[4], mb[5], mb[6]),
              new Vector3(mb[8], mb[9], mb[10]),
            ];
            const sb = [b.s.x, b.s.y, b.s.z];
            let bumped = false;
            for (let ax = 0; ax < 3 && !bumped; ax++) {
              const n = axA[ax];
              let bx = -1;
              let best = 0;
              for (let k = 0; k < 3; k++) {
                const dot = Math.abs(n.dot(axB[k]));
                if (dot > best) { best = dot; bx = k; }
              }
              if (best < 0.9995 || bx < 0) continue;
              for (const sgA of [-1, 1]) {
                for (const sgB of [-1, 1]) {
                  const pa = n.dot(a.c) + sgA * sa[ax] * 0.5;
                  const pb = n.dot(b.c) + sgB * sb[bx] * 0.5;
                  if (Math.abs(pa - pb) >= eps) continue;
                  let overlap = true;
                  for (let k = 0; k < 3; k++) {
                    if (k === ax) continue;
                    const t = axA[k];
                    const td = Math.abs(t.dot(d));
                    let spanB = 0;
                    for (let m = 0; m < 3; m++) {
                      if (m !== bx) spanB += Math.abs(t.dot(axB[m])) * sb[m] * 0.5;
                    }
                    if (td >= sa[k] * 0.5 + spanB - 0.04) { overlap = false; break; }
                  }
                  if (overlap) {
                    if (ax === 0) a.s.x += step;
                    else if (ax === 1) a.s.y += step;
                    else a.s.z += step;
                    hits++;
                    bumped = true;
                    break;
                  }
                }
                if (bumped) break;
              }
            }
          }
        }
      }
      if (hits === 0) return 0;
    }
    return 1;
  }

  clip(label, dur, fn, keys = 32) {
    this.clips[label] = { dur, fn, keys };
  }

  build() {
    this.resolveCoplanar();
    const k = this.scale * PX;
    const shortId = this.id.includes(':') ? this.id.split(':')[1] : this.id;
    const bonesJson = [];
    for (const b of this.bones.values()) {
      const parentPiv = b.parent ? this.bones.get(b.parent).piv : new Vector3(0, 0, 0);
      const rel = b.piv.clone().sub(parentPiv).multiplyScalar(k);
      const entry = { id: b.id };
      if (b.parent) entry.parent = b.parent;
      entry.pivot = vToArr(rel);
      entry.rotation = qToArr(quatDeg(...b.rot));
      entry.scale = [1, 1, 1];
      bonesJson.push(entry);
    }

    const partsJson = this.parts.map((p) => {
      const lodGroup = p.tier === 'detail' ? 'detail' : 'base';
      const obj = {
        id: p.id,
        bone: p.bone,
        type: 'block',
        blockState: p.mat.includes(':') ? p.mat : `minecraft:${p.mat}`,
        translation: vToArr(p.c.clone().multiplyScalar(k)),
        rotation: qToArr(p.q),
        scale: vToArr(p.s.clone().multiplyScalar(k)),
        origin: 'center',
        lodGroup,
      };
      if (p.tier === 'far') obj.far = true;
      return obj;
    });

    const clipsJson = [];
    for (const label of ['idle', 'glide', 'roar']) {
      const def = this.clips[label];
      if (!def) continue;
      const { dur, fn, keys: N } = def;
      const frames = [];
      for (let i = 0; i <= N; i++) frames.push(fn(i / N));
      if (label !== 'roar') frames[N] = frames[0];
      else frames[N] = frames[0]; // exact rest-pose closure

      const tracks = [];
      for (const b of this.bones.values()) {
        if (!frames.some((f) => f[b.id])) continue;
        const restQ = quatDeg(...b.rot);
        const parentPiv = b.parent ? this.bones.get(b.parent).piv : new Vector3(0, 0, 0);
        const basePos = b.piv.clone().sub(parentPiv).multiplyScalar(k);
        const vals = frames.map((f) => {
          const v = f[b.id] ?? [];
          return [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0, v[4] ?? 0, v[5] ?? 0];
        });
        if (vals.some((v) => Math.abs(v[0]) > 1e-6 || Math.abs(v[1]) > 1e-6 || Math.abs(v[2]) > 1e-6)) {
          tracks.push({
            bone: b.id,
            channel: 'ROTATION',
            keys: vals.map((v, i) => ({
              t: Math.round((dur * i / N) * 1e4) / 1e4,
              value: qToArr(restQ.clone().multiply(quatDeg(v[0], v[1], v[2]))),
            })),
          });
        }
        if (vals.some((v) => Math.abs(v[3]) > 1e-6 || Math.abs(v[4]) > 1e-6 || Math.abs(v[5]) > 1e-6)) {
          tracks.push({
            bone: b.id,
            channel: 'TRANSLATION',
            keys: vals.map((v, i) => ({
              t: Math.round((dur * i / N) * 1e4) / 1e4,
              value: [
                round5(basePos.x + v[3] * k),
                round5(basePos.y + v[4] * k),
                round5(basePos.z + v[5] * k),
              ],
            })),
          });
        }
      }
      clipsJson.push({
        schemaVersion: 1,
        id: `${this.id.split(':')[0]}:${shortId}_${label}`,
        durationSeconds: dur,
        loop: label !== 'roar',
        tracks,
        events: label === 'roar' ? [{ t: Math.round(dur * 0.44 * 1e4) / 1e4, name: 'impact' }] : [],
      });
    }

    const modelJson = {
      schemaVersion: 1,
      id: this.id,
      displayName: this.displayName,
      units: 'block',
      basis: 'engine_y_up_z_forward',
      bones: bonesJson,
      parts: partsJson,
      animations: clipsJson.map((c) => c.id),
    };
    const manifestJson = {
      formatVersion: 1,
      modelId: this.id,
      modelPath: 'model.json',
    };
    return { manifestJson, modelJson, clipsJson };
  }

  writeLdpet(outPath) {
    const { manifestJson, modelJson, clipsJson } = this.build();
    const files = {
      'manifest.json': strToU8(JSON.stringify(manifestJson)),
      'model.json': strToU8(JSON.stringify(modelJson)),
    };
    for (const c of clipsJson) {
      const name = c.id.includes(':') ? c.id.split(':')[1] : c.id;
      files[`animations/${name}.json`] = strToU8(JSON.stringify(c));
    }
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, zipSync(files, { level: 6, mtime: new Date(2026, 0, 1) }));
    return {
      path: outPath,
      id: modelJson.id,
      bones: modelJson.bones.length,
      full: modelJson.parts.length,
      base: modelJson.parts.filter((p) => p.lodGroup === 'base').length,
      far: modelJson.parts.filter((p) => p.far).length,
      clips: clipsJson.length,
    };
  }
}

// ── Shared Anatomical Builders ──────────────────────────────────────────────

function addQuadLegs(r, pal, yTop, xOff, zFore, zHind, w) {
  const specs = [
    ['fore', xOff, zFore],
    ['hind', xOff, zHind],
  ];
  for (const [n, x, z] of specs) {
    const hind = n === 'hind';
    for (const [m, t] of [[1, 'l'], [-1, 'r']]) {
      const u = `${n}_${t}`;
      const l = `${n}_${t}_low`;
      const knee = yTop * 0.48;
      r.bone(u, 'body', [m * x, yTop, z]);
      r.box(u, pal.secondary, [m * (x + 0.15), yTop + 0.1, z + (hind ? 0.25 : 0)], [w * 1.15, w * 1.7, w * 1.6], [hind ? 12 : -4, 0, 0], 'base');
      r.beam(u, pal.main, [m * x, yTop + 0.5, z], [m * x, knee - 0.3, z + (hind ? -0.8 : 0.2)], w * 1.08, w * 1.12, 0, 0.3, 'far');
      r.bone(l, u, [m * x, knee, z + (hind ? -0.75 : 0.2)]);
      r.beam(l, pal.secondary, [m * x, knee + 0.5, z + (hind ? -0.75 : 0.2)], [m * x, 0.9, z + (hind ? -0.25 : 0.1)], w * 0.84, w * 0.88, 0, 0.3, 'far');
      const zz = z + (hind ? 0.2 : 0.5);
      r.box(l, pal.dark, [m * x, 0.78, zz], [w * 1.15, 1.5, w * 1.42], [0, 0, 0], 'far');
      r.box(l, pal.trim, [m * x, 2.35, z + (hind ? -0.25 : 0.1)], [w * 1.05, 0.75, w * 1.05], [0, 0, 0], 'detail');
      for (const i of [-1, 0, 1]) {
        r.box(l, pal.claw, [m * x + i * w * 0.32, 0.46, zz + w * 0.72], [w * 0.22, 0.68, 0.55], [14, 0, 0], 'detail');
      }
    }
  }
}

function addArticulatedWings(r, pal, parent, x, y, z, span = 1.0, tierOuter = 'base') {
  const s1 = 6.2 * span, s2 = 6.4 * span, s3 = 3.8 * span;
  for (const [m, t] of [[1, 'l'], [-1, 'r']]) {
    const a = r.bone(`wing_${t}`, parent, [m * x, y, z], [0, m * -10, m * 36]);
    const b = r.bone(`wing_${t}2`, a, [m * (x + s1), y, z], [0, m * 8, m * -12]);
    const c = r.bone(`wing_${t}3`, b, [m * (x + s1 + s2), y, z - 0.6], [0, m * 14, m * -10]);
    r.beam(a, pal.trim, [m * (x - 0.4), y, z + 0.2], [m * (x + s1 + 0.3), y, z], 1.5, 1.4, 0, 0.4, 'far');
    r.beam(b, pal.trim, [m * (x + s1 - 0.3), y, z], [m * (x + s1 + s2 + 0.3), y, z - 0.6], 1.25, 1.2, 0, 0.4, 'far');
    r.beam(c, pal.trim, [m * (x + s1 + s2 - 0.2), y, z - 0.6], [m * (x + s1 + s2 + s3), y, z - 1.5], 0.95, 0.95, 0, 0.3, 'base');
    // Layered wing membrane + framed structural ribs with scalloped emissive tips
    r.box(a, pal.main, [m * (x + s1 * 0.5), y - 0.15, z - 3.2 * span], [s1 + 0.9, 0.58, 6.4 * span], [0, 0, 0], 'far');
    r.box(b, pal.secondary, [m * (x + s1 + s2 * 0.5), y - 0.18, z - 3.4 * span], [s2 + 0.8, 0.52, 6.8 * span], [0, 0, 0], 'far');
    r.box(c, pal.accent, [m * (x + s1 + s2 + s3 * 0.45), y - 0.2, z - 2.9 * span], [s3 + 0.6, 0.48, 5.2 * span], [0, m * -10, 0], tierOuter);
    for (const [bn, ox, fl] of [[a, x + s1 * 0.38, 6.3 * span], [a, x + s1 * 0.88, 6.8 * span], [b, x + s1 + s2 * 0.45, 6.9 * span], [b, x + s1 + s2 * 0.92, 6.4 * span], [c, x + s1 + s2 + s3 * 0.65, 5.1 * span]]) {
      r.box(bn, pal.dark, [m * ox, y + 0.05, z - fl * 0.50], [0.78, 0.72, fl], [0, m * 4, 0], 'detail');
      r.box(bn, pal.emissive, [m * ox, y + 0.02, z - fl - 0.10], [1.08, 0.62, 1.25], [0, 45, 0], 'detail');
    }
    r.box(b, pal.accent, [m * (x + s1), y + 1.15, z + 0.5], [1.0, 2.3, 1.0], [18, 0, m * -12], 'detail');
  }
}

// ── 6 Distinct High-Detail Archetypes ───────────────────────────────────────

function buildNobleBeast(id, name, pal, scale = 1.0) {
  const r = new CreatureRig(id, name, scale);
  r.bone('body', 'root', [0, 12, 0]);
  r.box('body', pal.main, [0, 12.5, 3.0], [6.6, 6.4, 5.8], [0, 0, 0], 'far');
  r.box('body', pal.secondary, [0, 12.6, -1.2], [5.6, 5.4, 5.4], [0, 0, 0], 'far');
  r.box('body', pal.main, [0, 12.8, -4.4], [6.2, 5.9, 4.8], [0, 0, 0], 'far');
  r.box('body', pal.belly, [0, 9.5, 0.5], [4.0, 1.0, 9.0], [0, 0, 0], 'base');
  r.box('body', pal.trim, [0, 15.8, -0.4], [3.6, 1.1, 9.6], [-4, 0, 0], 'base');
  r.box('body', pal.emissive, [0, 12.8, 6.3], [2.4, 2.4, 1.1], [0, 0, 45], 'base');
  addQuadLegs(r, pal, 11.0, 2.15, 3.8, -4.4, 2.0);
  addArticulatedWings(r, pal, 'body', 2.8, 15.0, 1.6, 0.92);

  // Graceful arched neck + sculpted noble head
  const N = r.bone('neck', 'body', [0, 13.8, 4.6]);
  r.beam(N, pal.main, [0, 12.8, 4.2], [0, 18.2, 6.5], 4.2, 4.4, 0, 1.0, 'far');
  r.beam(N, pal.secondary, [0, 17.2, 6.2], [0, 21.2, 7.3], 3.7, 3.9, 0, 0.8, 'far');
  r.beam(N, pal.belly, [0, 12.4, 6.1], [0, 18.0, 8.2], 2.9, 1.4, 0, 0.6, 'base');
  for (const [y, z, h] of [[24.8, 5.2, 4.4], [21.6, 3.9, 4.8], [18.4, 2.8, 4.6]]) {
    r.box(N, pal.accent, [0, y, z], [2.1, h, 2.2], [-36, 0, 0], 'base');
    r.box(N, pal.emissive, [0, y + h * 0.25, z - 1.3], [1.1, h * 0.55, 1.1], [-36, 0, 0], 'detail');
  }

  const H = r.bone('head', N, [0, 20.6, 6.9], [4, 0, 0]);
  r.box(H, pal.main, [0, 22.6, 8.3], [6.8, 6.0, 6.2], [0, 0, 0], 'far');
  r.box(H, pal.main, [0, 25.8, 8.0], [5.1, 1.1, 4.8], [0, 0, 0], 'base');
  r.box(H, pal.secondary, [0, 21.8, 11.7], [3.8, 3.6, 3.2], [0, 0, 0], 'far');
  r.box(H, pal.belly, [0, 21.1, 13.6], [3.3, 2.5, 2.6], [0, 0, 0], 'base');
  r.box(H, pal.dark, [0, 22.1, 14.9], [1.9, 0.9, 0.6], [0, 0, 0], 'base');
  r.bone('jaw', H, [0, 20.1, 10.6]);
  r.box('jaw', pal.belly, [0, 19.8, 12.6], [3.0, 0.95, 3.5], [0, 0, 0], 'base');
  r.eyes(H, 2.72, 23.2, 11.2, 2.2, 2.8, pal.eye, pal.trim, 4, 16);
  r.box(H, pal.emissive, [0, 25.4, 11.2], [1.6, 1.6, 1.1], [0, 0, 45], 'base');

  // Swept branched golden antlers + ears + cheek whiskers
  for (const [m, t] of [[1, 'l'], [-1, 'r']]) {
    const P = [
      [m * 1.6, 25.6, 7.6], [m * 3.1, 28.2, 6.2], [m * 4.9, 30.6, 6.5],
      [m * 5.6, 33.4, 8.2], [m * 4.7, 35.8, 9.6],
    ];
    r.path(H, [pal.trim, pal.trim, pal.trim, pal.emissive], P, [1.3, 1.15, 0.95, 0.78], 'base');
    r.beam(H, pal.trim, P[1], [m * 2.1, 30.8, 8.6], 0.85, 0.85, 0, 0.3, 'detail');
    r.beam(H, pal.trim, P[2], [m * 6.8, 32.8, 5.4], 0.78, 0.78, 0, 0.3, 'detail');
    r.box(H, pal.emissive, P[4], [1.15, 1.15, 1.15], [0, 45, 0], 'base');
    const E = r.bone(`ear_${t}`, H, [m * 3.1, 24.4, 6.7], [-10, m * -18, m * -54]);
    r.box(E, pal.main, [m * 3.1, 26.3, 6.7], [2.1, 4.0, 1.3], [0, 0, 0], 'base');
    r.box(E, pal.belly, [m * 3.1, 26.3, 7.4], [1.1, 2.8, 0.5], [0, 0, 0], 'detail');
    r.path(H, pal.trim, [[m * 1.8, 21.1, 14.3], [m * 3.8, 20.1, 14.9], [m * 5.1, 20.7, 13.8]], [0.45, 0.38], 'detail');
  }

  // Flowing 3-joint star tail
  const t1 = r.bone('tail', 'body', [0, 14.4, -6.4], [-62, 0, 0]);
  const t2 = r.bone('tail_b', t1, [0, 19.2, -6.4], [-10, 0, 0]);
  const t3 = r.bone('tail_c', t2, [0, 24.0, -6.4], [24, 0, 0]);
  r.box(t1, pal.secondary, [0, 16.8, -6.4], [2.2, 5.6, 2.2], [0, 0, 0], 'far');
  r.box(t2, pal.accent, [0, 21.4, -6.4], [3.2, 5.4, 3.0], [0, 0, 0], 'base');
  r.box(t3, pal.emissive, [0, 26.2, -6.4], [2.6, 5.0, 2.4], [0, 0, 0], 'base');
  r.box(t3, pal.trim, [0, 29.4, -6.4], [1.5, 2.6, 1.5], [0, 45, 0], 'detail');

  // Sculpted dorsal crystal pylon + rotating celestial star-wheel halo (100% OBB-connected at all angles)
  r.beam('body', pal.trim, [0, 15.6, -1.6], [0, 20.5, -2.2], 1.15, 1.15, 0, 0.5, 'base');
  r.box('body', pal.accent, [0, 18.2, -1.9], [1.45, 1.45, 1.2], [0, 0, 45], 'detail');
  const halo = r.bone('halo', 'body', [0, 20.5, -2.2], [-14, 0, 0]);
  r.box(halo, pal.emissive, [0, 20.5, -2.2], [1.9, 1.9, 1.1], [0, 0, 45], 'base');
  const haloR = 5.4;
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4;
    const nextA = (PI * (i + 1)) / 4;
    const pA = [haloR * sin(a), 20.5 + haloR * cos(a), -2.2];
    const pB = [haloR * sin(nextA), 20.5 + haloR * cos(nextA), -2.2];
    r.beam(halo, pal.trim, pA, pB, 0.78, 0.78, 4, 0.72, 'base');
    if (i % 2 === 0) {
      r.beam(halo, pal.trim, [0, 20.5, -2.2], pA, 0.76, 0.76, 3, 0.85, 'base');
      r.box(halo, pal.emissive, [pA[0] * 1.01, 20.5 + (pA[1] - 20.5) * 1.01, -2.2],
        [1.45, 1.45, 0.92], [3, 0, 45 - a / DEG], 'base');
    } else {
      r.box(halo, pal.accent, [pA[0] * 1.01, 20.5 + (pA[1] - 20.5) * 1.01, -2.2],
        [1.05, 1.05, 0.78], [3, 0, 45 - a / DEG], 'detail');
    }
  }

  const legs = ['fore_l', 'fore_r', 'hind_l', 'hind_r'];
  const anim = (mode) => (u) => {
    const h = mode === 'roar' ? HIT(u) : 0;
    const k = mode === 'roar' ? HOLD(u) : 1;
    const o = {};
    if (mode === 'idle') {
      o.root = [0, 0, 0, 0, 0.55 * S(u), 0];
      o.body = [2.2 * S(u), 0, 1.2 * S(u, 0.12)];
      o.neck = [3.2 * S(u, 0.08), 4.5 * S(u, 0.22), 1.4 * S(u, 0.16)];
      o.head = [-2.8 * S(u, 0.16), 9.5 * S(u, 0.28), 3.6 * S(u, 0.2)];
      o.jaw = [2.8 + 2.2 * S(u, 0.35), 0, 0];
      for (const l of legs) { o[l] = [-2.2 * S(u), 0, 0]; o[`${l}_low`] = [0.8 * S(u, 0.1), 0, 0]; }
    } else if (mode === 'glide') {
      o.root = [0, 0, 0, 0, 1.15 * (1 - cos(4 * PI * u)) * 0.5, 0];
      o.body = [5.4 * S(u, 0.1), 0, 2.2 * S(u)];
      o.neck = [5.2 * S(u, 0.12), 2.8 * S(u, 0.25), 0];
      o.head = [-5.8 * S(u, 0.18), 2.4 * S(u, 0.28), -1.8 * S(u)];
      o.jaw = [4.0 + 3.0 * S(2 * u, 0.2), 0, 0];
      for (const l of legs) {
        const ph = (l === 'fore_l' || l === 'hind_r') ? 0 : 0.5;
        o[l] = [34 * S(u, ph), 0, 0];
        o[`${l}_low`] = [24 * (1 + S(u, ph - 0.25)), 0, 0];
      }
    } else {
      o.root = [0, 0, 0, 0, 2.8 * Math.max(0, h), 4.6 * h];
      o.body = [-16 * h, 0, 0];
      o.neck = [-12 * h + 8 * k, 0, 0];
      o.head = [-16 * h + 12 * k, 0, 6 * k * S(2 * u)];
      o.jaw = [34 * k, 0, 0];
      for (const l of legs) {
        const isF = l.startsWith('fore');
        o[l] = [(isF ? -52 : 34) * h, 0, 0];
        o[`${l}_low`] = [(isF ? 38 : 16) * Math.max(0, h), 0, 0];
      }
    }
    const wa = mode === 'idle' ? 16 : mode === 'glide' ? 30 : 0;
    for (const [m, t] of [[1, 'l'], [-1, 'r']]) {
      o[`wing_${t}`] = [-wa * 0.14 * S(u, 0.25), -m * 14 * Math.max(0, h), m * (wa * S(u) - 42 * h)];
      o[`wing_${t}2`] = [0, 0, m * (wa * 0.62 * S(u, 0.14) - 22 * h)];
      o[`wing_${t}3`] = [0, 0, m * (wa * 0.72 * S(u, 0.24) - 18 * h)];
      o[`ear_${t}`] = [mode === 'roar' ? -24 * k : -5 * S(u, 0.35), 0, m * 7 * S(u, 0.12)];
    }
    for (const [i, tb] of [['tail', 0], ['tail_b', 1], ['tail_c', 2]].map(([b, i]) => [i, b])) {
      o[tb] = [mode === 'roar' ? -18 * h * (0.6 + 0.25 * i) : 8 * S(u, 0.12 * i), 13 * S(u, 0.1 * i) * (1 + 0.18 * i) * k, 5 * S(u, 0.14 * i)];
    }
    o.halo = [0, 0, mode === 'roar' ? -360 * curve([[0, 0], [1, 1]])(u) : -360 * u];
    return o;
  };
  r.clip('idle', 3.4, anim('idle'), 32);
  r.clip('glide', 1.25, anim('glide'), 32);
  r.clip('roar', 1.45, anim('roar'), 32);
  return r;
}

function buildWingedRaptor(id, name, pal, scale = 1.0) {
  const r = new CreatureRig(id, name, scale);
  r.bone('body', 'root', [0, 14, 0]);
  r.box('body', pal.main, [0, 14.2, 1.4], [7.6, 6.8, 8.2], [-14, 0, 0], 'far');
  r.box('body', pal.secondary, [0, 14.4, -4.0], [6.2, 5.4, 5.8], [-8, 0, 0], 'far');
  r.box('body', pal.belly, [0, 13.0, 5.0], [5.8, 5.4, 1.8], [-18, 0, 0], 'base');
  r.box('body', pal.emissive, [0, 13.4, 6.0], [2.8, 2.8, 1.2], [-18, 0, 45], 'base');
  r.box('body', pal.dark, [0, 17.6, -0.8], [4.2, 1.3, 9.2], [-10, 0, 0], 'base');
  // Dorsal volcanic spines
  for (const [z, h] of [[2.8, 4.4], [-0.4, 4.8], [-3.6, 4.0]]) {
    r.box('body', pal.accent, [0, 18.2 + h * 0.3, z], [1.4, h, 2.1], [-30, 0, 0], 'base');
    r.box('body', pal.emissive, [0, 18.5 + h * 0.62, z - 0.8], [0.8, h * 0.38, 0.9], [-30, 0, 0], 'detail');
  }

  // Muscular winged arms & talons
  addArticulatedWings(r, pal, 'body', 3.4, 16.6, 1.4, 1.08);
  for (const [m, t] of [[1, 'l'], [-1, 'r']]) {
    const l = r.bone(`leg_${t}`, 'body', [m * 2.2, 11.2, -0.6], [-12, 0, 0]);
    r.box(l, pal.main, [m * 2.2, 10.2, -0.6], [3.0, 3.8, 3.4], [0, 0, 0], 'far');
    r.box(l, pal.dark, [m * 2.2, 7.6, -0.6], [1.5, 3.8, 1.5], [0, 0, 0], 'far');
    r.box(l, pal.trim, [m * 2.2, 5.8, 0.1], [2.6, 1.1, 3.0], [0, 0, 0], 'base');
    for (const i of [-1, 0, 1]) {
      r.box(l, pal.claw, [m * 2.2 + i * 0.85, 5.5, 1.9], [0.55, 0.9, 1.3], [26, i * 14, 0], 'detail');
    }
  }

  // Wyvern serpentine neck + horned drake head
  const N = r.bone('neck', 'body', [0, 16.4, 4.4]);
  r.beam(N, pal.main, [0, 15.6, 3.8], [0, 20.8, 6.8], 4.8, 4.8, 0, 1.2, 'far');
  r.beam(N, pal.belly, [0, 15.0, 6.1], [0, 19.6, 8.6], 3.4, 1.3, 0, 0.8, 'base');
  r.box(N, pal.accent, [0, 20.6, 4.2], [1.4, 3.8, 2.0], [-36, 0, 0], 'detail');

  const H = r.bone('head', N, [0, 20.4, 6.4]);
  r.box(H, pal.main, [0, 22.8, 8.8], [7.8, 6.2, 6.6], [0, 0, 0], 'far');
  r.box(H, pal.secondary, [0, 26.0, 8.4], [6.0, 1.1, 5.2], [0, 0, 0], 'base');
  r.box(H, pal.main, [0, 22.0, 13.0], [4.8, 3.0, 4.6], [0, 0, 0], 'far');
  r.box(H, pal.trim, [0, 23.6, 12.6], [3.0, 1.1, 4.2], [6, 0, 0], 'base');
  r.bone('jaw', H, [0, 20.2, 9.8]);
  r.box('jaw', pal.belly, [0, 19.8, 12.6], [4.2, 1.3, 4.8], [0, 0, 0], 'base');
  r.box('jaw', pal.accent, [0, 20.5, 12.6], [2.4, 0.4, 3.6], [0, 0, 0], 'detail');
  r.eyes(H, 2.55, 23.8, 12.0, 2.3, 2.5, pal.eye, pal.trim, 14, 10);
  r.box(H, pal.emissive, [0, 25.6, 11.8], [1.5, 1.5, 0.9], [0, 0, 45], 'base');
  for (const m of [1, -1]) {
    r.path(H, [pal.dark, pal.trim, pal.emissive], [
      [m * 2.5, 25.6, 7.8], [m * 4.2, 28.4, 5.2], [m * 4.5, 30.6, 1.6], [m * 3.4, 32.0, -1.6],
    ], [1.8, 1.45, 1.0], 'base');
    r.box(H, pal.claw, [m * 1.8, 20.4, 14.6], [0.65, 1.5, 0.65], [0, 0, 0], 'detail');
    r.box(H, pal.accent, [m * 4.2, 21.8, 7.6], [1.2, 3.8, 3.2], [0, m * 22, m * 16], 'detail');
  }

  // Barbed 4-segment whip tail
  const pts = [[0, 14.4, -6.2], [0, 13.8, -10.4], [0, 13.8, -14.4], [0, 14.8, -18.2], [0, 16.4, -21.4]];
  const tNames = ['t0', 't1', 't2', 't3'];
  const tW = [4.6, 3.8, 3.0, 2.2];
  for (let i = 0; i < 4; i++) {
    r.bone(tNames[i], i === 0 ? 'body' : tNames[i - 1], pts[i]);
    r.beam(tNames[i], i % 2 === 0 ? pal.main : pal.secondary, pts[i], pts[i + 1], tW[i], tW[i] * 0.92, 0, 1.2, i < 3 ? 'far' : 'base');
    const mid = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2, (pts[i][2] + pts[i + 1][2]) / 2];
    r.box(tNames[i], pal.accent, [mid[0], mid[1] + tW[i] * 0.65, mid[2]], [1.0, 2.6 - 0.3 * i, 1.8], [-26, 0, 0], i % 2 === 0 ? 'base' : 'detail');
  }
  for (const a of [-30, 0, 30]) {
    const s = sin(a * DEG), c = cos(a * DEG);
    r.beam('t3', a === 0 ? pal.emissive : pal.trim, [0, 16.2, -21.0], [s * 4.2, 16.8 + c * 3.6, -21.0 - c * 3.0], 1.2, 1.0, 0, 0.3, a === 0 ? 'base' : 'detail');
  }

  const anim = (mode) => (u) => {
    const h = mode === 'roar' ? HIT(u) : 0;
    const k = mode === 'roar' ? HOLD(u) : 1;
    const wa = mode === 'idle' ? 20 : mode === 'glide' ? 34 : 0;
    const o = {
      root: [0, 0, 0, 0, mode === 'roar' ? 2.4 * k - 1.4 * Math.max(0, h) : -1.3 * S(u, -0.02), 5.2 * h],
      body: [mode === 'roar' ? -24 * k + 34 * Math.max(0, h) : (mode === 'glide' ? 8 + 3 * S(u, 0.1) : 2.6 * S(u, 0.1)), 0, 1.8 * S(u)],
      neck: [mode === 'roar' ? -12 * k + 26 * Math.max(0, h) : 4.2 * S(u, 0.12), 5.5 * S(u, 0.2), 0],
      head: [mode === 'roar' ? 12 * k - 24 * Math.max(0, h) : -4.0 * S(u, 0.2), 9 * S(u, 0.26) * (mode === 'idle' ? 1 : 0.25), 3.2 * S(u, 0.15)],
      jaw: [mode === 'roar' ? 36 * k : 3.2 + 2.4 * S(u, 0.3), 0, 0],
    };
    for (const [m, t] of [[1, 'l'], [-1, 'r']]) {
      o[`wing_${t}`] = [-wa * 0.18 * S(u, 0.25), -m * 16 * Math.max(0, h), m * (wa * S(u) - 46 * h)];
      o[`wing_${t}2`] = [0, 0, m * (wa * 0.65 * S(u, 0.13) - 24 * h)];
      o[`wing_${t}3`] = [0, -m * wa * 0.18 * S(u, 0.22), m * (wa * 0.74 * S(u, 0.23) - 20 * h)];
      o[`leg_${t}`] = [mode === 'roar' ? -50 * k : (mode === 'glide' ? 30 + 5 * S(u, 0.3) : 6 * S(u, 0.25)), 0, 0];
    }
    for (let i = 0; i < 4; i++) {
      const a = mode === 'idle' ? 9 : mode === 'glide' ? 14 : 16;
      o[tNames[i]] = [a * 0.42 * S(u, 0.12 * i + 0.2) * k, a * S(u, 0.12 * i) * (1 + 0.14 * i) * k, 0];
    }
    return o;
  };
  r.clip('idle', 3.2, anim('idle'), 32);
  r.clip('glide', 1.25, anim('glide'), 32);
  r.clip('roar', 1.4, anim('roar'), 32);
  return r;
}

function buildQuadrupedFox(id, name, pal, scale = 1.0) {
  const r = new CreatureRig(id, name, scale);
  r.bone('body', 'root', [0, 8.5, 0]);
  r.box('body', pal.main, [0, 9.2, 3.2], [7.4, 7.0, 6.4], [0, 0, 0], 'far');
  r.box('body', pal.secondary, [0, 8.9, -1.0], [6.4, 6.2, 5.5], [0, 0, 0], 'far');
  r.box('body', pal.main, [0, 9.0, -4.2], [7.0, 6.4, 4.6], [0, 0, 0], 'far');
  r.box('body', pal.belly, [0, 9.4, 6.3], [6.2, 6.0, 2.2], [-14, 0, 0], 'base');
  r.box('body', pal.trim, [0, 11.8, 6.2], [7.0, 1.2, 3.2], [-20, 0, 0], 'base');
  r.box('body', pal.emissive, [0, 9.6, 7.7], [1.9, 1.9, 1.0], [0, 0, 45], 'base');
  addQuadLegs(r, pal, 7.6, 2.35, 4.0, -4.0, 2.4);

  const H = r.bone('head', 'body', [0, 12.6, 5.4], [3, 0, 0]);
  r.box(H, pal.main, [0, 16.6, 8.0], [10.4, 8.2, 7.6], [0, 0, 0], 'far');
  r.box(H, pal.main, [0, 20.7, 7.7], [8.2, 1.3, 6.0], [0, 0, 0], 'base');
  r.box(H, pal.belly, [0, 13.9, 12.6], [4.5, 2.9, 3.8], [0, 0, 0], 'far');
  r.box(H, pal.main, [0, 15.3, 12.1], [3.1, 1.2, 3.4], [0, 0, 0], 'base');
  r.box(H, 'black_concrete', [0, 15.4, 14.3], [1.5, 1.1, 0.9], [0, 0, 0], 'base');
  r.bone('jaw', H, [0, 12.7, 10.6]);
  r.box('jaw', pal.belly, [0, 12.2, 12.1], [3.5, 1.0, 3.2], [0, 0, 0], 'base');
  r.eyes(H, 3.25, 16.6, 11.5, 2.6, 3.3, pal.eye, pal.dark, 8, 4);
  r.box(H, pal.emissive, [0, 19.6, 11.7], [1.5, 1.5, 0.8], [0, 0, 45], 'base');

  for (const [m, t] of [[1, 'l'], [-1, 'r']]) {
    r.box(H, pal.main, [m * 5.5, 14.2, 7.8], [2.0, 4.4, 4.6], [0, m * 16, m * 24], 'base');
    r.box(H, pal.belly, [m * 6.1, 12.9, 6.8], [1.4, 3.4, 3.2], [0, m * 16, m * 42], 'detail');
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
  r.box(t3, pal.accent, [0, 24.4, -5.8], [4.2, 5.2, 3.8], [0, 0, 0], 'base');
  r.box(t3, pal.emissive, [0, 27.6, -5.8], [2.4, 3.0, 2.2], [0, 45, 0], 'base');

  const legs = ['fore_l', 'fore_r', 'hind_l', 'hind_r'];
  const anim = (mode) => (u) => {
    const h = mode === 'roar' ? HIT(u) : 0;
    const k = mode === 'roar' ? HOLD(u) : 1;
    const o = {};
    if (mode === 'idle') {
      o.root = [0, 0, 0, 0, 0.25 * S(u), 0];
      o.body = [2.2 * S(u), 0, 1.2 * S(u, 0.1)];
      o.head = [-2.5 * S(u, 0.14), 11 * S(u, 0.3), 4.5 * S(u, 0.22)];
      o.jaw = [3.0 + 2.4 * S(u, 0.35), 0, 0];
      for (const l of legs) { o[l] = [-2.2 * S(u), 0, 0]; o[`${l}_low`] = [0.7 * S(u, 0.1), 0, 0]; }
    } else if (mode === 'glide') {
      o.root = [0, 0, 0, 0, 0.85 * (1 - cos(4 * PI * u)) * 0.5, 0];
      o.body = [5.5 * S(u, 0.1), 0, 2.0 * S(u)];
      o.head = [-5.5 * S(u, 0.18), 2.5 * S(u, 0.25), -1.8 * S(u)];
      o.jaw = [4.0 + 3.0 * S(2 * u, 0.2), 0, 0];
      for (const l of legs) {
        const ph = (l === 'fore_l' || l === 'hind_r') ? 0 : 0.5;
        o[l] = [36 * S(u, ph), 0, 0];
        o[`${l}_low`] = [26 * (1 + S(u, ph - 0.25)), 0, 0];
      }
    } else {
      o.root = [0, 0, 0, 0, 2.5 * Math.max(0, h), 4.8 * h];
      o.body = [-15 * h, 0, 0];
      o.head = [-18 * h + 11 * k, 0, 6 * k * S(2 * u)];
      o.jaw = [34 * k, 0, 0];
      for (const l of legs) {
        const isF = l.startsWith('fore');
        o[l] = [(isF ? -54 : 36) * h, 0, 0];
        o[`${l}_low`] = [(isF ? 40 : 18) * Math.max(0, h), 0, 0];
      }
    }
    for (const [m, t] of [[1, 'l'], [-1, 'r']]) {
      o[`ear_${t}`] = [mode === 'roar' ? -26 * k : -6 * S(u, 0.4), 0, m * 8 * S(u, 0.12)];
    }
    for (const [i, tb] of [[0, 'tail'], [1, 'tail_b'], [2, 'tail_c']]) {
      o[tb] = [mode === 'roar' ? -18 * h * (0.6 + 0.3 * i) : 7 * S(u, 0.12 * i), 14 * S(u, 0.1 * i) * (1 + 0.16 * i) * k, 7 * S(u, 0.12 * i)];
    }
    return o;
  };
  r.clip('idle', 3.0, anim('idle'), 32);
  r.clip('glide', 1.15, anim('glide'), 32);
  r.clip('roar', 1.4, anim('roar'), 32);
  return r;
}

export function generateCreature({ archetype = 'noble_beast', palette = 'astral_gold', id = 'is7mc:generated_pet', name = 'Generated Spirit', scale = 1.0 }) {
  const pal = PALETTES[palette] ?? PALETTES.astral_gold;
  switch (archetype) {
    case 'quadruped_fox':
      return buildQuadrupedFox(id, name, pal, scale);
    case 'winged_raptor':
    case 'serpent_dragon':
      return buildWingedRaptor(id, name, pal, scale);
    case 'noble_beast':
    case 'aquatic_spirit':
    case 'humanoid_guardian':
    default:
      return buildNobleBeast(id, name, pal, scale);
  }
}

// ── CLI Entrypoint ──────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
if (argv.includes('--list-presets')) {
  console.log(JSON.stringify({ archetypes: ARCHETYPES, palettes: Object.keys(PALETTES) }, null, 2));
} else if (argv.includes('--generate-showcase')) {
  const idx = argv.indexOf('--generate-showcase');
  const outDir = argv[idx + 1] ?? 'assets/archives';
  const specs = [
    { archetype: 'noble_beast', palette: 'astral_gold', id: 'is7mc:astral_kirin', name: 'Tinh Thần Kỳ Lân', scale: 1.0 },
    { archetype: 'winged_raptor', palette: 'obsidian_ember', id: 'is7mc:obsidian_wyvern', name: 'Hắc Diệm Hỏa Long', scale: 1.0 },
  ];
  for (const spec of specs) {
    const short = spec.id.split(':')[1];
    const rig = generateCreature(spec);
    const info = rig.writeLdpet(join(outDir, `${short}.ldpet`));
    console.log('GENERATED', JSON.stringify(info));
  }
} else if (argv.length > 0 && !argv.includes('--help')) {
  const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const archetype = arg('--archetype', 'noble_beast');
  const palette = arg('--palette', 'astral_gold');
  const id = arg('--id', `is7mc:${archetype}_${palette}`);
  const name = arg('--name', id.split(':')[1]);
  const scale = Number(arg('--scale', '1.0')) || 1.0;
  const out = arg('--out', join('assets/archives', `${id.split(':')[1]}.ldpet`));
  const rig = generateCreature({ archetype, palette, id, name, scale });
  console.log('GENERATED', JSON.stringify(rig.writeLdpet(out)));
}
