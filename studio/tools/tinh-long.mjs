// Tinh Long, the star-eater: a boss-sized packet-Display dragon. Units are blocks, Y up, +Z forward, +X right.
// Run: node studio/tools/tinh-long.mjs
import { Euler, Matrix4, Quaternion, Vector3, CatmullRomCurve3 } from 'three';
import { strToU8, zipSync } from 'fflate';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

// One night-sky family: indigo hide, near-black armour, lilac belly, violet sails, ivory and a little gold.
const HIDE = 'blue_wool', DEEP = 'blue_concrete', ARMOR = 'obsidian', BELLY = 'amethyst_block', SAIL = 'purple_concrete', NIGHT = 'black_concrete';
const HEM = 'magenta_concrete', GOLD = 'gold_block', BONE = 'bone_block', PALE = 'calcite', IVORY = 'quartz_block';
const STAR = 'sea_lantern', AURA = 'pearlescent_froglight', GLASS = 'magenta_stained_glass';

const rad = Math.PI / 180, TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const Q = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * rad, y * rad, z * rad, 'YXZ'));
const smooth = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;
const pulse = (t, a, peak, hold, end) => smooth(a, peak, t) * (1 - smooth(hold, end, t));
const basis = (x, y, z) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
/** Orientation whose +Z follows d and whose +Y stays as close to `up` as possible. */
function facing(d, up = V(0, 1, 0)) {
  const z = d.clone().normalize();
  const x = up.clone().cross(z).normalize();
  return basis(x, z.clone().cross(x), z);
}

// ------------------------------------------------------------------ rig
const bones = [], parts = [], restWorld = new Map(), byId = new Map();
/** Joints are authored in world space; the local transform is derived. */
function joint(id, parent, worldPos, worldQ = Q()) {
  const P = parent ? restWorld.get(parent) : { m: new Matrix4(), q: Q() };
  const local = { pos: worldPos.clone().applyMatrix4(P.m.clone().invert()), rot: P.q.clone().invert().multiply(worldQ), scale: V(1, 1, 1) };
  restWorld.set(id, { m: P.m.clone().multiply(new Matrix4().compose(local.pos, local.rot, local.scale)), q: worldQ.clone() });
  const bone = { id, parent, local };
  bones.push(bone);
  byId.set(id, bone);
  return id;
}
function box(bone, label, block, center, size, q = Q(), lod = 'detail') {
  parts.push({ id: bone + '_' + label, bone, block, center, size, q, lod });
}
function beam(bone, label, block, a, b, width, height = width, lod = 'detail', extra = 0.45, roll = 0) {
  const A = V(...a), B = V(...b), d = B.clone().sub(A);
  const q = Q(-Math.atan2(d.y, Math.hypot(d.x, d.z)) / rad, Math.atan2(d.x, d.z) / rad, 0).multiply(Q(0, 0, roll));
  box(bone, label, block, A.lerp(B, 0.5).toArray(), [width, height, d.length() + Math.min(width, height) * extra], q, lod);
}
/** An armour plate lying on a gold plate that shows only as a thin rim. */
function plate(bone, label, c, size, q = Q(), lod = 'detail', rim = 0.09, block = ARMOR) {
  const down = V(0, -size[1] * 0.34, 0).applyQuaternion(q);
  box(bone, label, block, c, size, q, lod);
  box(bone, label + '_rim', GOLD, [c[0] + down.x, c[1] + down.y, c[2] + down.z], [size[0] + rim, size[1] * 0.62, size[2] + rim], q);
}
/** A blade: a thin square stood on its corner, so only a triangle shows above the back. */
function blade(bone, label, block, c, size, lean = 0, lod = 'detail', thick = 0.08) {
  box(bone, label, block, c, [thick, size, size], Q(45 + lean, 0, 0), lod);
}
/** A diamond scale leaning out of the flank, tail-side edge lifted. */
function scale(bone, label, s, x, y, z, size, lod = 'detail') {
  box(bone, label, DEEP, [s * x, y, z], [0.09, size, size * 1.25], Q(0, s * 7, 0).multiply(Q(45, 0, 0)), lod);
}
const each = (fn) => { for (const s of [-1, 1]) fn(s, s < 0 ? 'l' : 'r'); };

joint('root', undefined, V());
joint('body', 'root', V(0, 2.62, -1.55));
joint('hips', 'body', V(0, 2.62, -1.55), Q(-4, 0, 0));
joint('waist', 'body', V(0, 2.62, -1.2), Q(-8, 0, 0));
joint('chest', 'waist', V(0, 2.86, 0.1), Q(-12, 0, 0));

// ---- trunk. Every mass is a wide box crossed with a tall one, which chamfers the silhouette.
function trunk(id, z, w, h, len, lod = 'base') {
  box(id, 'wide', HIDE, [0, 0, z], [w, h * 0.58, len], Q(), lod);
  box(id, 'tall', HIDE, [0, 0, z], [w * 0.7, h, len * 0.97], Q(), lod);
}
trunk('chest', 0.25, 1.95, 1.95, 1.75);
trunk('waist', 0.35, 1.45, 1.5, 1.7);
trunk('hips', -0.1, 1.62, 1.55, 1.35);
for (const [i, z, y, w] of [[0, 0.94, -0.8, 1.02], [1, 0.45, -0.94, 1.12], [2, -0.12, -0.98, 1.04]])
  box('chest', 'keel' + i, BELLY, [0, y, z], [w, 0.3, 0.72], Q(i ? -6 : -38, 0, 0), i < 2 ? 'base' : 'detail');
box('waist', 'keel', BELLY, [0, -0.7, 0.3], [0.9, 0.22, 1.5], Q(4, 0, 0), 'base');
box('hips', 'keel', BELLY, [0, -0.72, -0.15], [0.86, 0.2, 1.05], Q(), 'base');
plate('chest', 'back0', [0, 1.0, 0.5], [1.12, 0.2, 0.86], Q(10, 0, 0), 'base');
plate('chest', 'back1', [0, 1.03, -0.22], [1.16, 0.2, 0.86], Q(8, 0, 0), 'base');
plate('waist', 'back', [0, 0.78, 0.32], [0.98, 0.18, 0.86], Q(8, 0, 0), 'base');
plate('hips', 'back', [0, 0.82, 0.02], [1.02, 0.18, 0.96], Q(6, 0, 0), 'base');
// heart: a star set into the breast
box('chest', 'heart_rim', GOLD, [0, -0.3, 1.18], [0.78, 0.78, 0.2], Q(14, 0, 45), 'base');
box('chest', 'heart_seat', NIGHT, [0, -0.31, 1.22], [0.62, 0.62, 0.2], Q(14, 0, 45));
box('chest', 'heart', STAR, [0, -0.32, 1.27], [0.44, 0.44, 0.22], Q(14, 0, 45), 'base');
each((s, n) => {
  plate('chest', n + '_breast', [s * 0.66, 0.12, 1.02], [0.62, 0.16, 0.92], Q(82, s * 24, s * 10), 'base', 0.08);
  plate('chest', n + '_pauldron0', [s * 1.0, 0.5, 0.42], [0.92, 0.18, 1.12], Q(0, 0, -s * 58), 'base');
  plate('chest', n + '_pauldron1', [s * 1.13, 0.04, 0.4], [0.7, 0.16, 0.96], Q(0, 0, -s * 78));
  box('chest', n + '_rib0', SAIL, [s * 0.985, -0.2, -0.28], [0.06, 0.52, 0.2], Q(-24, 0, 0));
  box('chest', n + '_rib1', SAIL, [s * 0.985, -0.16, -0.58], [0.06, 0.44, 0.16], Q(-24, 0, 0));
  for (const [i, z, y] of [[0, 0.85, 0.12], [1, 0.42, -0.12], [2, 0.05, 0.14]]) scale('waist', n + '_scale' + i, s, 0.72, y, z, 0.42, i ? 'detail' : 'base');
  plate('hips', n + '_haunch', [s * 0.86, 0.26, 0.0], [0.72, 0.16, 0.98], Q(0, 0, -s * 66), 'base');
});
blade('chest', 'blade0', SAIL, [0, 1.16, 0.62], 0.56, -12, 'base');
blade('chest', 'blade1', SAIL, [0, 1.2, 0.02], 0.6, -12, 'base');
blade('waist', 'blade0', SAIL, [0, 0.94, 0.62], 0.54, -12, 'base');
blade('waist', 'blade1', SAIL, [0, 0.9, 0.05], 0.5, -12);
blade('hips', 'blade', SAIL, [0, 0.96, -0.2], 0.5, -12, 'base');

// ---- neck and tail follow curves; each segment is a joint
function spine(prefix, parent, points, count, width, build) {
  const pts = new CatmullRomCurve3(points, false, 'centripetal').getSpacedPoints(count);
  let last = parent;
  for (let i = 0; i < count; i++) {
    const d = pts[i + 1].clone().sub(pts[i]);
    last = joint(prefix + i, last, pts[i], prefix === 'tail' ? facing(d.clone().negate()) : facing(d, V(0, 0.5, -1)));
    build(last, i, d.length(), width(i / (count - 1)));
  }
  return { last, end: pts[count] };
}
const NECKS = 7, TAILS = 12;
const neck = spine('neck', 'chest', [V(0, 3.38, 0.72), V(0, 3.85, 1.55), V(0, 4.62, 2.0), V(0, 5.42, 1.98), V(0, 5.98, 2.3)], NECKS,
  (u) => lerp(1.34, 0.74, Math.pow(u, 0.8)), (id, i, len, w) => {
    const z = len / 2, e = i % 2 ? 0.012 : 0;
    box(id, 'wide', HIDE, [0, 0, z], [w + e, w * 0.6, len + w * 0.3], Q(), 'base');
    box(id, 'tall', HIDE, [0, 0.02, z], [w * 0.7 + e, w * 0.98, len + w * 0.3], Q(), 'base');
    box(id, 'throat', BELLY, [0, -w * 0.47, z + 0.04], [w * 0.62, w * 0.2, len * 1.12], Q(-9, 0, 0), 'base');
    if (i % 2 === 0) plate(id, 'nape', [0, w * 0.5, z], [w * 0.6, w * 0.14, len * 1.16], Q(8, 0, 0), 'base', 0.06);
    each((s, n) => scale(id, n + '_scale', s, w * 0.5, 0.02, z, w * 0.36, i % 2 ? 'detail' : 'base'));
    blade(id, 'blade', i > 4 ? HEM : SAIL, [0, w * 0.6, z], w * 0.4, -14, i % 2 ? 'detail' : 'base', 0.07);
  });
const tail = spine('tail', 'hips', [V(0, 2.62, -2.05), V(0, 2.25, -2.95), V(0.1, 1.35, -3.95), V(0.55, 0.62, -5.0), V(1.25, 0.42, -6.05),
  V(1.6, 0.62, -7.1), V(1.2, 1.35, -7.95), V(0.35, 2.35, -8.2)], TAILS, (u) => lerp(1.32, 0.24, Math.pow(u, 0.72)), (id, i, len, w) => {
  const z = -len / 2, e = i % 2 ? 0.012 : 0;
  box(id, 'wide', HIDE, [0, 0, z], [w + e, w * 0.6, len + w * 0.34], Q(), 'base');
  box(id, 'tall', HIDE, [0, 0, z], [w * 0.7 + e, w * 0.98, len + w * 0.34], Q(), 'base');
  if (i < 9) box(id, 'belly', BELLY, [0, -w * 0.46, z], [w * 0.6, w * 0.2, len * 1.1], Q(6, 0, 0), i % 2 ? 'detail' : 'base');
  if (i % 2 === 0 && i < 10) plate(id, 'plate', [0, w * 0.5, z], [w * 0.6, w * 0.14, len * 1.12], Q(8, 0, 0), i < 6 ? 'base' : 'detail', 0.06);
  if (i < 9) each((s, n) => scale(id, n + '_scale', s, w * 0.5, 0.02, z, w * 0.36, i % 2 ? 'detail' : 'base'));
  blade(id, 'blade', i > 7 ? HEM : SAIL, [0, w * 0.6, z], Math.max(0.2, w * 0.42), -12, i % 2 ? 'detail' : 'base', 0.07);
});
// tail blade: a star held between two violet flukes
box(tail.last, 'gem', AURA, [0, 0, -1.02], [0.26, 0.44, 0.44], Q(45, 0, 0), 'base');
box(tail.last, 'clasp', GOLD, [0, 0, -0.68], [0.34, 0.34, 0.16], Q(0, 0, 45), 'base');
each((s, n) => {
  beam(tail.last, n + '_fluke0', SAIL, [0, s * 0.08, -0.62], [0, s * 0.5, -1.02], 0.1, 0.24, 'base');
  beam(tail.last, n + '_fluke1', HEM, [0, s * 0.42, -0.84], [0, s * 0.34, -1.62], 0.1, 0.2, 'base');
});

// ---- head, authored at 1:1 then enlarged as one piece
const HEAD_SCALE = 1.42;
joint('head', neck.last, neck.end, Q(12, 0, 0));
{
  const h = 'head';
  box(h, 'skull', HIDE, [0, 0.06, 0.08], [0.72, 0.5, 0.72], Q(), 'base');
  box(h, 'dome', HIDE, [0, 0.28, 0.02], [0.48, 0.26, 0.72], Q(6, 0, 0), 'base');
  box(h, 'muzzle', HIDE, [0, -0.02, 0.76], [0.36, 0.28, 0.84], Q(7, 0, 0), 'base');
  box(h, 'nose', HIDE, [0, -0.05, 1.17], [0.32, 0.22, 0.2], Q(20, 0, 0), 'base');
  plate(h, 'ridge', [0, 0.17, 0.7], [0.2, 0.1, 0.82], Q(13, 0, 0), 'base', 0.045);
  plate(h, 'brow', [0, 0.41, 0.12], [0.38, 0.09, 0.56], Q(14, 0, 0), 'base', 0.05);
  box(h, 'gem_rim', GOLD, [0, 0.38, 0.42], [0.2, 0.07, 0.2], Q(20, 45, 0), 'base');
  box(h, 'gem', STAR, [0, 0.41, 0.42], [0.13, 0.08, 0.13], Q(20, 45, 0), 'base');
  box(h, 'palate', HEM, [0, -0.17, 0.62], [0.34, 0.05, 0.86], Q(7, 0, 0));
  blade(h, 'nose_blade', IVORY, [0, 0.1, 1.12], 0.15, -18, 'base', 0.05);
  joint('jaw', h, V(0, -0.2, 0.02).applyMatrix4(restWorld.get(h).m), restWorld.get(h).q.clone().multiply(Q(15, 0, 0)));
  const j = 'jaw';
  box(j, 'bar', HIDE, [0, -0.05, 0.5], [0.32, 0.14, 0.98], Q(), 'base');
  box(j, 'chin', HIDE, [0, -0.05, 0.98], [0.26, 0.17, 0.2], Q(-10, 0, 0), 'base');
  box(j, 'under', BELLY, [0, -0.14, 0.44], [0.24, 0.08, 0.8], Q(-3, 0, 0));
  box(j, 'tongue', HEM, [0, 0.05, 0.46], [0.15, 0.05, 0.74], Q(-4, 0, 0));
  box(j, 'ember', AURA, [0, 0.05, 0.06], [0.3, 0.14, 0.14], Q());
  blade(j, 'beard0', SAIL, [0, -0.16, 0.86], 0.2, 24, 'detail', 0.06);
  blade(j, 'beard1', HEM, [0, -0.17, 0.56], 0.17, 24, 'detail', 0.05);
  each((s, n) => {
    box(h, n + '_taper', HIDE, [s * 0.2, -0.03, 0.72], [0.17, 0.25, 0.84], Q(7, -s * 9, 0), 'base');
    box(h, n + '_cheek', HIDE, [s * 0.35, -0.06, 0.12], [0.2, 0.42, 0.54], Q(0, -s * 10, 0), 'base');
    plate(h, n + '_jowl', [s * 0.45, -0.1, 0.04], [0.34, 0.08, 0.46], Q(0, -s * 10, -s * 84), 'detail', 0.05);
    box(h, n + '_socket', NIGHT, [s * 0.335, 0.13, 0.42], [0.1, 0.17, 0.34], Q(16, -s * 17, 0), 'base');
    box(h, n + '_eye', STAR, [s * 0.372, 0.115, 0.44], [0.07, 0.095, 0.24], Q(20, -s * 17, 0), 'base');
    box(h, n + '_lid', ARMOR, [s * 0.35, 0.235, 0.42], [0.2, 0.1, 0.5], Q(21, -s * 17, -s * 8), 'base');
    box(h, n + '_nostril', NIGHT, [s * 0.1, 0.03, 1.25], [0.07, 0.06, 0.07], Q(20, s * 20, 0));
    box(h, n + '_fang', IVORY, [s * 0.15, -0.2, 1.06], [0.07, 0.2, 0.07], Q(6, 45, 0), 'base');
    [0.88, 0.7, 0.52].forEach((z, i) => box(h, n + '_tooth' + i, PALE, [s * (0.18 + i * 0.03), -0.16 - i * 0.015, z], [0.05, 0.11, 0.11], Q(45, -s * 9, 0)));
    box(j, n + '_fang', IVORY, [s * 0.11, 0.07, 0.99], [0.06, 0.17, 0.06], Q(0, 45, 0));
    [0.8, 0.62].forEach((z, i) => box(j, n + '_tooth' + i, PALE, [s * 0.14, 0.03, z], [0.05, 0.1, 0.1], Q(45, 0, 0)));
    // crown: long horns sweep back and lift at the tips, a shorter pair below, spurs on the jaw
    const horn = [[0.24, 0.3, -0.12], [0.36, 0.5, -0.5], [0.5, 0.62, -0.95], [0.6, 0.82, -1.38], [0.62, 1.16, -1.7], [0.56, 1.52, -1.84]].map((p) => [p[0] * s, p[1], p[2]]);
    [[BONE, 0.24], [BONE, 0.2], [PALE, 0.16], [PALE, 0.12], [IVORY, 0.075]].forEach(([m, w], i) =>
      beam(h, n + '_horn' + i, m, horn[i], horn[i + 1], w, w, i < 4 ? 'base' : 'detail', 0.5, 45));
    beam(h, n + '_horn_ring', GOLD, [s * 0.265, 0.34, -0.2], [s * 0.3, 0.4, -0.3], 0.27, 0.27, 'base', 0, 45);
    beam(h, n + '_spur0', BONE, [s * 0.38, 0.1, -0.12], [s * 0.6, 0.1, -0.56], 0.15, 0.15, 'base', 0.4, 45);
    beam(h, n + '_spur1', IVORY, [s * 0.6, 0.1, -0.56], [s * 0.72, 0.22, -0.92], 0.09, 0.09, 'detail', 0.4, 45);
    beam(h, n + '_spike', PALE, [s * 0.4, -0.18, -0.04], [s * 0.58, -0.32, -0.42], 0.1, 0.1, 'detail', 0.3, 45);
    // ear sails between the horns
    box(h, n + '_sail0', SAIL, [s * 0.46, 0.24, -0.34], [0.05, 0.36, 0.56], Q(18, -s * 26, -s * 26), 'base');
    box(h, n + '_sail1', HEM, [s * 0.58, 0.34, -0.62], [0.04, 0.24, 0.34], Q(24, -s * 26, -s * 26));
  });
}

const WINGTIP = {}, MOUTH = [0, -0.2, 1.3];
// ---- wings: a short raised arm, five long rays and a sail that runs back into the flank
const WING = {
  shoulder: [0.72, 3.5, 0.12], elbow: [2.1, 4.25, -0.42], wrist: [2.75, 6.05, 0.05],
  rays: [[7.3, 9.3, -0.6], [8.6, 6.1, -1.3], [7.1, 3.0, -1.85], [4.3, 1.35, -2.1]], root: [0.7, 2.7, -1.8],
};
/** Fill the triangle apex-A-B with radial cells whose outer edge is scalloped. */
function sail(bone, label, apex, A, B, lift) {
  const a = V(...A).sub(V(...apex)), b = V(...B).sub(V(...apex));
  const normal = a.clone().cross(b).normalize();
  const rings = [[0.04, 0.35, 2, SAIL], [0.33, 0.68, 2, SAIL], [0.64, 1, 5, SAIL]];
  for (const [ri, [s0, s1, n, block]] of rings.entries()) {
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      const ray = a.clone().lerp(b, u);
      const edge = ri === 2 ? 0.985 - 0.24 * Math.sin(Math.PI * u) : 1;
      const r0 = s0, r1 = ri === 2 ? edge : s1;
      const dir = ray.clone().normalize(), across = normal.clone().cross(dir);
      const width = (a.distanceTo(b) / n) * r1 * Math.abs(b.clone().sub(a).normalize().dot(across)) + 0.05;
      const c = V(...apex).addScaledVector(ray, (r0 + r1) / 2).addScaledVector(normal, lift + ((k + ri) % 2) * 0.012);
      box(bone, label + ri + k, block, c.toArray(), [width, 0.045, ray.length() * (r1 - r0)], basis(across, normal, dir), 'base');
      if (ri === 2) {
        const h = V(...apex).addScaledVector(ray, r1 * 0.97).addScaledVector(normal, lift);
        box(bone, label + 'hem' + k, HEM, h.toArray(), [width, 0.09, 0.25], basis(across, normal, dir));
      }
    }
  }
}
each((s, n) => {
  const m = (p) => [p[0] * s, p[1], p[2]];
  const S = m(WING.shoulder), E = m(WING.elbow), W = m(WING.wrist);
  const rel = (p, o) => p.map((v, i) => v - o[i]);
  const up = joint('wing_' + n, 'chest', V(...S)), fore = joint('wing_' + n + '2', up, V(...E)), hand = joint('wing_' + n + '3', fore, V(...W));
  const e = rel(E, S), w = rel(W, E);
  beam(up, 'arm', HIDE, [0, 0, 0], e, 0.5, 0.5, 'base', 0.5, 45);
  beam(up, 'biceps', HIDE, [0, 0, 0], e.map((v) => v * 0.62), 0.6, 0.6, 'base', 0.2);
  beam(up, 'band', GOLD, e.map((v) => v * 0.66), e.map((v) => v * 0.74), 0.58, 0.58, 'base', 0, 45);
  box(up, 'socket', HIDE, [0, 0, 0], [0.72, 0.72, 0.72], Q(20, 0, 45), 'base');
  beam(fore, 'arm', HIDE, [0, 0, 0], w, 0.36, 0.36, 'base', 0.5, 45);
  beam(fore, 'guard', ARMOR, w.map((v, i) => v * 0.2 + (i === 2 ? 0.14 : 0)), w.map((v, i) => v * 0.8 + (i === 2 ? 0.14 : 0)), 0.34, 0.2, 'base', 0);
  box(fore, 'elbow', GOLD, [0, 0, 0], [0.4, 0.4, 0.4], Q(45, 35, 0), 'base');
  box(hand, 'wrist', GOLD, [0, 0, 0], [0.36, 0.36, 0.36], Q(45, 35, 0), 'base');
  box(hand, 'wrist_star', STAR, [0, 0, 0.14], [0.22, 0.22, 0.2], Q(0, 0, 45), 'base');
  beam(hand, 'thumb0', BONE, [0, 0, 0], m([0.02, 0.6, 0.22]), 0.2, 0.2, 'base', 0.3, 45);
  beam(hand, 'thumb1', IVORY, m([0.02, 0.6, 0.22]), m([-0.12, 1.02, 0.5]), 0.11, 0.11, 'detail', 0.3, 45);
  const rays = WING.rays.map((p) => rel(m(p), W)), root = rel(m(WING.root), W);
  WINGTIP[n] = rays[0].map((v) => v * 1.09);
  rays.forEach((r, i) => {
    const mid = r.map((v, k) => v * 0.52 + (k === 2 ? 0.12 : 0)); // a slight bow
    beam(hand, 'ray' + i + 'a', ARMOR, [0, 0, 0], mid, 0.2 - i * 0.015, 0.2 - i * 0.015, 'base', 0.3, 45);
    beam(hand, 'ray' + i + 'b', ARMOR, mid, r, 0.13 - i * 0.008, 0.13 - i * 0.008, 'base', 0.3, 45);
    beam(hand, 'claw' + i, IVORY, r.map((v) => v * 0.88), r.map((v, k) => v * 1.09), 0.09, 0.09, 'detail', 0.2, 45);
  });
  for (let i = 0; i < 3; i++) sail(hand, 'sail' + i + '_', [0, 0, 0], rays[i], rays[i + 1], 0);
  sail(hand, 'sail3_', [0, 0, 0], rays[3], root, 0);
  // stars scattered over the sail
  const at = (i, u, r) => { const a = V(...rays[i]), b = i === 3 ? V(...root) : V(...rays[i + 1]); return a.lerp(b, u).multiplyScalar(r).toArray(); };
  [[0, 0.4, 0.42, 0.13], [0, 0.6, 0.72, 0.2], [1, 0.3, 0.56, 0.16], [1, 0.66, 0.8, 0.12], [2, 0.45, 0.5, 0.2], [2, 0.3, 0.8, 0.12], [3, 0.4, 0.62, 0.14]]
    .forEach(([i, u, r, k], q) => box(hand, 'star' + q, STAR, at(i, u, r), [k, k, 0.24], Q(0, 0, 45), q % 2 ? 'detail' : 'base'));
});

// ---- legs: authored straight down, posed by inverse kinematics
const LEGS = {};
/** World orientation of a limb whose -Y runs along `dir` and whose +Z leans toward `front`. */
function limbQ(dir, front) {
  const y = dir.clone().normalize().negate();
  const z = front.clone().addScaledVector(y, -front.dot(y)).normalize();
  return basis(y.clone().cross(z), y, z);
}
function solve(hip, ankle, l1, l2, pole) {
  const d = ankle.clone().sub(hip);
  const len = Math.min(d.length(), (l1 + l2) * 0.999);
  d.normalize();
  const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  const c = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len);
  const knee = hip.clone().addScaledVector(d, l1 * c).addScaledVector(side, l1 * Math.sqrt(Math.max(0, 1 - c * c)));
  const end = hip.clone().addScaledVector(d, len);
  return { upper: knee.clone().sub(hip), lower: end.clone().sub(knee), knee, end };
}
function leg(n, s, fore) {
  const id = (fore ? 'fore_' : 'hind_') + n;
  const L = LEGS[id] = {
    s, fore, parent: fore ? 'chest' : 'hips', l1: fore ? 1.2 : 1.32, l2: fore ? 1.18 : 1.3,
    foot: fore ? V(s * 1.16, 0, 1.02) : V(s * 1.18, 0, -1.72), lift: fore ? V(0, 0.34, -0.12) : V(0, 0.72, -0.42),
    pole: fore ? V(s * 0.3, 0, -1) : V(s * 0.35, 0, 1), hip: fore ? V(s * 0.92, 2.55, 0.62) : V(s * 0.78, 2.5, -1.62),
  };
  const r = solve(L.hip, L.foot.clone().add(L.lift), L.l1, L.l2, L.pole);
  const front = V(s * 0.12, 0, 1);
  joint(id, L.parent, L.hip, limbQ(r.upper, front));
  joint(id + '2', id, r.knee, limbQ(r.lower, front));
  joint(id + '3', id + '2', r.end, Q(0, s * 8, 0));
  const [a, b, c] = [id, id + '2', id + '3'];
  const w = fore ? 0.62 : 0.8;
  box(a, 'wide', HIDE, [0, -L.l1 * 0.42, 0], [w * 0.74, L.l1 * 1.14, w * 1.08], Q(), 'base');
  box(a, 'tall', HIDE, [0, -L.l1 * 0.4, 0], [w, L.l1 * 0.98, w * 0.74], Q(), 'base');
  plate(a, 'guard', [s * w * 0.52, -L.l1 * 0.5, 0], [L.l1 * 0.62, 0.12, w * 0.74], Q(0, 0, -s * 90), 'detail', 0.07);
  box(b, 'wide', HIDE, [0, -L.l2 * 0.5, 0], [w * 0.56, L.l2 * 1.12, w * 0.7], Q(), 'base');
  plate(b, 'greave', [0, -L.l2 * 0.5, fore ? w * 0.36 : w * 0.38], [w * 0.52, 0.12, L.l2 * 0.72], Q(90, 0, 0), 'base', 0.07);
  blade(b, 'spur', PALE, [0, -0.08, fore ? -w * 0.4 : w * 0.42], 0.24, 0, 'detail', 0.12);
  // foot bone: from the ankle down to the ground
  const g = -L.lift.y;
  if (!fore) beam(c, 'hock', HIDE, [0, 0, 0], [0, g + 0.2, 0.36], 0.36, 0.4, 'base', 0.8);
  box(c, 'paw', HIDE, [0, g + 0.17, fore ? 0.16 : 0.5], [0.58, 0.3, 0.6], Q(8, 0, 0), 'base');
  for (const t of [-1, 0, 1]) {
    const x = t * 0.21, z = (fore ? 0.4 : 0.74) + (t ? 0 : 0.08);
    box(c, 'toe' + (t + 1), HIDE, [x, g + 0.12, z], [0.18, 0.22, 0.36], Q(6, t * 10, 0), 'base');
    beam(c, 'claw' + (t + 1), IVORY, [x * 1.1, g + 0.16, z + 0.14], [x * 1.25, g + 0.03, z + 0.42], 0.11, 0.11, 'detail', 0.2, 45);
  }
}
each((s, n) => { leg(n, s, true); leg(n, s, false); });
const bodyParts = parts.length;

// ------------------------------------------------------------------ effect pool: free cubes that become every effect
const LIGHT = 48, STONE = 12, VEIL = 12, pool = [];
for (let i = 0; i < LIGHT + STONE + VEIL; i++) {
  const id = i < LIGHT ? 'light' + i : i < LIGHT + STONE ? 'stone' + (i - LIGHT) : 'veil' + (i - LIGHT - STONE);
  joint(id, 'root', V(0, 3, 0));
  box(id, 'cube', i < LIGHT ? AURA : i >= LIGHT + STONE ? GLASS : i % 2 ? 'crying_obsidian' : BELLY, [0, 0, 0], [1, 1, 1], Q(), i < 32 || i >= LIGHT ? 'base' : 'detail');
  pool.push(id);
}
byId.get('head').local.scale.setScalar(HEAD_SCALE);

// ------------------------------------------------------------------ pose tools
function fk(state, id) {
  const bone = byId.get(id), s = state.get(id);
  const m = new Matrix4().compose(s.pos, s.rot, s.scale);
  if (!bone.parent) return { m, q: s.rot.clone() };
  const p = fk(state, bone.parent);
  return { m: p.m.multiply(m), q: p.q.multiply(s.rot) };
}
const at = (state, id, local = [0, 0, 0]) => V(...local).applyMatrix4(fk(state, id).m);
function poser() {
  const state = new Map(bones.map((b) => [b.id, { pos: b.local.pos.clone(), rot: b.local.rot.clone(), scale: b.local.scale.clone() }]));
  return {
    state,
    turn(id, x = 0, y = 0, z = 0) { state.get(id).rot.multiply(Q(x, y, z)); },
    move(id, x = 0, y = 0, z = 0) { state.get(id).pos.add(V(x, y, z)); },
  };
}
/** Plant every foot, or tuck it when the dragon is airborne. `feet` overrides targets per leg. */
function plant(p, air = 0, feet = {}) {
  for (const [id, L] of Object.entries(LEGS)) {
    const P = fk(p.state, L.parent);
    const hip = at(p.state, id);
    const tuckedBy = V(L.s * 0.16, L.fore ? -1.35 : -1.5, L.fore ? 0.35 : -1.05).applyQuaternion(P.q).add(hip);
    const ground = L.foot.clone().add(L.lift).add(feet[id] ?? V());
    const target = ground.lerp(tuckedBy, air);
    const front = V(L.s * 0.12, 0, 1).applyQuaternion(Q().slerp(P.q, air));
    const pole = L.pole.clone().applyQuaternion(Q().slerp(P.q, air));
    const r = solve(hip, target, L.l1, L.l2, pole);
    const uq = limbQ(r.upper, front), lq = limbQ(r.lower, front);
    const fq = Q(0, L.s * 8, 0).slerp(P.q.clone().multiply(Q(L.fore ? 38 : 58, 0, 0)), air);
    p.state.get(id).rot = P.q.clone().invert().multiply(uq);
    p.state.get(id + '2').rot = uq.clone().invert().multiply(lq);
    p.state.get(id + '3').rot = lq.clone().invert().multiply(fq);
  }
}
/** Shared body language; every clip dials in amounts. Angles in degrees, distances in blocks. */
function act(p, o = {}) {
  const { phase = 0, lift = 0, bob = 0.05, pitch = 0, arch = 0, neck: nk = 0, neckYaw = 0, sway = 3, head = 0, jaw = 0,
    flap = 5, spread = 0, fold = 0, sweep = 0, tail: tl = 0, tailSway = 4, air = 0, feet = {}, slide = 0, roll = 0 } = o;
  const wave = (lag) => Math.sin(phase - lag);
  p.move('body', 0, lift + bob * wave(0.4), slide);
  p.turn('body', -pitch, 0, roll);
  p.turn('chest', -arch + 0.9 * wave(0.9), 0, 0);
  each((s, n) => {
    p.turn('wing_' + n, sweep * 0.3, s * sweep, s * (flap * wave(0) + spread - fold));
    p.turn('wing_' + n + '2', 0, s * -fold * 0.3, s * (flap * 0.45 * wave(0.6) + spread * 0.35 - fold * 0.5));
    p.turn('wing_' + n + '3', 0, s * -fold * 0.4, s * (flap * 0.6 * wave(1.1) + spread * 0.3 - fold * 0.7));
  });
  const share = [0.5, 0.9, 1, 0.6, 0, -0.8, -1.2];
  for (let i = 0; i < NECKS; i++) p.turn('neck' + i, -nk * share[i] * 0.4 + 0.9 * wave(1.2 + i * 0.35), neckYaw / NECKS + sway * 0.3 * wave(1.8 + i * 0.4), 0);
  p.turn('head', head - 1.6 * wave(3.0) + pitch * 0.5 + arch * 0.5, neckYaw * 0.3, 1.4 * wave(2.4));
  p.turn('jaw', jaw + 1.6 * wave(1.7), 0, 0);
  for (let i = 0; i < TAILS; i++) p.turn('tail' + i, tl * (i < 4 ? 0.3 : -0.12) - (i < 2 ? pitch * 0.45 : 0), tailSway * (0.4 + i * 0.09) * wave(0.6 + i * 0.42), 0);
  plant(p, air, feet);
}

// ------------------------------------------------------------------ effects: each helper places pool cubes
function cube(fx, i, pos, size, rot = Q()) {
  fx[i] = { pos: pos.clone(), rot: rot.clone(), scale: Array.isArray(size) ? V(...size) : V(size, size, size) };
}
const stone = (fx, i, ...a) => cube(fx, LIGHT + i, ...a);
const veil = (fx, i, ...a) => cube(fx, LIGHT + STONE + i, ...a);
/** A bar between two world points, drawn by any of the three placers above. */
function bar(fx, i, a, b, width, roll = 0, put = cube) {
  const d = b.clone().sub(a), len = d.length();
  const rot = len < 1e-4 ? Q() : Q(-Math.atan2(d.y, Math.hypot(d.x, d.z)) / rad, Math.atan2(d.x, d.z) / rad, 0).multiply(Q(0, 0, roll));
  put(fx, i, a.clone().lerp(b, 0.5), [width, width, len], rot);
}
function ring(fx, first, n, center, radius, width, height, spin = 0, put = cube) {
  for (let k = 0; k < n; k++) {
    const a = spin + (k * TAU) / n;
    put(fx, first + k, center.clone().add(V(Math.cos(a) * radius, 0, Math.sin(a) * radius)), [width, height, 2 * radius * Math.tan(Math.PI / n) + width * 0.4], Q(0, -a / rad, 0));
  }
}
/** Shock wave: a bright ring with a translucent violet wall chasing it. */
function shock(fx, first, u, reach, power = 1) {
  if (u <= 0 || u >= 1) return;
  const r = 0.8 + reach * Math.sqrt(u), fade = 1 - u;
  ring(fx, first, 16, V(0, 0.14, 0), r, 0.42 * fade * power, 0.24 * fade * power);
  ring(fx, 0, 12, V(0, 0.1 + 0.8 * fade * power, 0), r * 0.86, 0.12 * fade, 1.7 * fade * power, 0.13, veil);
}
/** Star motes drifting up around the dragon. */
function motes(fx, first, n, u, amount = 1) {
  for (let k = 0; k < n; k++) {
    const h = (k * 0.618 + u) % 1, a = k * 2.4 + u * 1.2, r = 2.7 + 1.3 * Math.sin(k * 1.7);
    cube(fx, first + k, V(Math.cos(a) * r, 0.3 + h * 5.5, Math.sin(a) * r - 0.6), 0.13 * amount * Math.sin(h * Math.PI), Q(45, a / rad, 45));
  }
}
/** Light streaming off both wing tips. */
function trails(fx, first, p, power, dir) {
  each((s, n) => {
    const i = first + (s < 0 ? 0 : 1);
    const tip = at(p.state, 'wing_' + n + '3', WINGTIP[n]);
    if (power > 0.01) bar(fx, i, tip, tip.clone().addScaledVector(dir, power), 0.1, 45);
  });
}
const shake = (t, f, k) => k * Math.sin(t * f);

// ------------------------------------------------------------------ clips: (t) => { pose, fx }
function idle(t, D = 4) {
  const p = poser(), fx = [], u = (t / D) * TAU;
  act(p, { phase: u, neckYaw: 12 * Math.sin(u), flap: 5, head: 2 });
  motes(fx, 0, 14, t / D);
  return { p, fx };
}

function glide(t, D = 2) {
  const p = poser(), fx = [], u = (t / D) * TAU;
  act(p, { phase: u, lift: 2.4 - 0.35 * Math.sin(u), bob: 0, flap: 27, spread: -20, sweep: 8, air: 1, pitch: -6, neck: -42, head: -16, tail: 7, tailSway: 5 });
  trails(fx, 0, p, 2.4 + Math.cos(u), V(0, 0.1, -1));
  for (let k = 0; k < 10; k++) {
    const h = (k * 0.618 + t / D) % 1, x = (k % 2 ? 1 : -1) * (1.8 + (k % 5) * 1.1), y = 1.2 + (k * 1.37) % 4.6, z = lerp(7, -8, h);
    bar(fx, 4 + k, V(x, y, z), V(x, y, z - 2 * Math.sin(h * Math.PI)), 0.05 * Math.sin(h * Math.PI), 45);
  }
  return { p, fx };
}

function roar(t) {
  const p = poser(), fx = [];
  const inhale = pulse(t, 0, 0.55, 0.6, 0.95), out = pulse(t, 0.7, 1.05, 2.1, 2.8);
  act(p, { phase: t * 2.1, flap: 3, pitch: -4 * inhale + 7 * out, lift: -0.22 * inhale + 0.1 * out, arch: -6 * inhale + 7 * out, neck: 14 * inhale - 16 * out,
    head: 16 * inhale - 14 * out + shake(t, 43, 1.6 * out), jaw: 26 * out, spread: 13 * out, fold: 16 * inhale, sweep: -8 * out, tail: 6 * out, neckYaw: shake(t, 9, 5 * out) });
  p.turn('head', 0, shake(t, 37, 2.5 * out), 0);
  shock(fx, 16, (t - 0.95) / 1.0, 7);
  for (let k = 0; k < 2; k++) { // two more waves follow the first
    const h = (t - 1.25 - k * 0.3) / 1.0;
    if (h > 0 && h < 1) ring(fx, k ? 32 : 0, 16, V(0, 0.14, 0), 0.8 + 6.4 * Math.sqrt(h), 0.24 * (1 - h), 0.16 * (1 - h), 0.1);
  }
  for (let k = 0; k < STONE; k++) { // shards torn off the ground by the voice
    const a = k * 2.4, r = 2.6 + (k % 4) * 0.8;
    stone(fx, k, V(Math.cos(a) * r, out * (0.5 + (k % 3) * 0.8) + 0.05 * Math.sin(t * 40 + k), Math.sin(a) * r), 0.34 * out, Q(t * 60 + k * 40, a / rad, 30));
  }
  return { p, fx };
}

function spawn(t) {
  const p = poser(), fx = [];
  const open = smooth(0.1, 0.9, t), close = 1 - smooth(3.0, 3.5, t), gate = open * close;
  const climb = smooth(0.95, 2.45, t), burst = smooth(2.05, 2.95, t), land = smooth(3.0, 3.38, t);
  const slam = pulse(t, 3.2, 3.42, 3.5, 4.0), cry = pulse(t, 3.75, 4.1, 5.0, 5.55);
  act(p, { phase: t * 2.4, lift: -10.5 * (1 - climb) + 3.6 * climb * (1 - land) - 0.5 * slam, slide: 1.1 * (1 - land), pitch: 66 * (1 - smooth(2.35, 3.3, t)) + 7 * cry,
    air: 1 - land, fold: 62 * (1 - burst), sweep: 24 * (1 - burst) - 6 * cry, spread: 14 * burst * (1 - land) + 13 * cry, flap: 4 + 16 * burst * (1 - land),
    neck: -20 * (1 - burst) - 14 * slam - 14 * cry, arch: 7 * cry, head: 18 * (1 - burst) + 12 * slam - 14 * cry + shake(t, 43, 1.6 * cry), jaw: 16 * pulse(t, 2.3, 2.6, 2.8, 3.1) + 26 * cry, tail: 6 * cry });
  // furled wings stay small until they clear the gate, then open with the burst
  each((_, n) => p.state.get('wing_' + n).scale.setScalar(lerp(0.4, 1, smooth(1.75, 2.85, t))));
  if (gate > 0) {
    // the gate: a violet disc of glass, a bright rim and a turning star
    for (let k = 0; k < 6; k++) veil(fx, k, V(0, 0.07 + k * 0.012, 0), [8.6 * gate, 0.04, 2.3 * gate], Q(0, k * 30 + t * 40, 0));
    ring(fx, 0, 20, V(0, 0.12, 0), 4.5 * gate, 0.22 * gate, 0.2 * gate, t * 0.5);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU - t * 0.7, b = a + TAU / 3;
      bar(fx, 20 + k, V(Math.cos(a) * 4.4 * gate, 0.16, Math.sin(a) * 4.4 * gate), V(Math.cos(b) * 4.4 * gate, 0.16, Math.sin(b) * 4.4 * gate), 0.12 * gate);
    }
    for (let k = 0; k < 20; k++) { // sparks pour upward around the climbing dragon
      const h = (t * 0.75 + k * 0.618) % 1, a = k * 2.4 + t * 2.2, r = 4.2 - 1.7 * h;
      bar(fx, 26 + k, V(Math.cos(a) * r, h * 8, Math.sin(a) * r), V(Math.cos(a) * r, h * 8 + 1.1, Math.sin(a) * r), 0.09 * gate * Math.sin(h * Math.PI), 45);
    }
    for (let k = 0; k < STONE; k++) {
      const a = (k / STONE) * TAU + t * 1.3, up = smooth(0.4 + k * 0.05, 1.5 + k * 0.05, t);
      stone(fx, k, V(Math.cos(a) * 5.1, 0.2 + up * (1.2 + (k % 3) * 1.5), Math.sin(a) * 5.1), [0.34 * gate * up, 0.8 * gate * up, 0.34 * gate * up], Q(t * 70, k * 50, 20));
    }
  } else motes(fx, 0, 14, t / 4, smooth(4.2, 5, t));
  if (t >= 3.5) shock(fx, 16, (t - 3.4) / 0.9, 8);
  return { p, fx };
}

function breath(t) {
  const p = poser(), fx = [];
  const charge = pulse(t, 0.1, 1.15, 1.3, 1.6), fire = pulse(t, 1.45, 1.65, 3.3, 3.6);
  const sweep = 24 * Math.sin((t - 1.6) * 3.4) * fire;
  act(p, { phase: t * 2.6, flap: 4, pitch: 8 * charge - 3 * fire, arch: 5 * charge, lift: 0.1 * charge - 0.22 * fire, neck: 24 * charge - 30 * fire, neckYaw: sweep,
    head: 10 * charge + 4 * fire, jaw: 10 * charge + 25 * fire, spread: 14 * charge + 9 * fire, sweep: 10 * charge - 6 * fire, tail: 5 * charge });
  const { q } = fk(p.state, 'head'), mouth = at(p.state, 'head', MOUTH);
  const grow = smooth(0.25, 1.35, t) * (1 - smooth(3.35, 3.65, t));
  if (grow > 0.01) {
    const s = grow * (0.5 + 0.35 * charge + 0.05 * Math.sin(t * 40));
    [[45, t * 400, 0], [0, -t * 340, 45], [t * 290, 45, 45]].forEach((r, i) => cube(fx, i, mouth, s * (1 - i * 0.06), Q(...r)));
    veil(fx, 0, mouth, s * 1.75, Q(t * 90, t * 130, 45));
    veil(fx, 1, mouth, s * 1.7, Q(45, -t * 110, t * 80));
  }
  if (charge > 0.01) for (let k = 0; k < 18; k++) { // starlight is inhaled
    const h = (t * 1.5 + k * 0.618) % 1, a = k * 2.39, b = k * 1.13, r = (1 - h) * 3.6;
    const c = mouth.clone().add(V(Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r));
    bar(fx, 3 + k, c, c.clone().lerp(mouth, 0.32), 0.09 * Math.sin(h * Math.PI) * charge, 45);
  }
  if (fire > 0.01) {
    const aim = V(0, 0, 1).applyQuaternion(q);
    const flat = Math.min(9.5, aim.y < -0.05 ? (mouth.y - 0.2) * Math.hypot(aim.x, aim.z) / -aim.y : 9.5);
    const yaw = Math.atan2(aim.x, aim.z);
    const end = V(mouth.x + Math.sin(yaw) * flat, 0.2, mouth.z + Math.cos(yaw) * flat);
    const dir = end.clone().sub(mouth), far = mouth.clone().addScaledVector(dir, 0.01);
    const thick = fire * (0.5 + 0.06 * Math.sin(t * 38));
    bar(fx, 21, far, end, thick, t * 200);
    bar(fx, 22, far, end, thick, 45 + t * 200);
    for (let k = 0; k < 3; k++) bar(fx, 2 + k, mouth.clone().addScaledVector(dir, k * 0.33), mouth.clone().addScaledVector(dir, k * 0.33 + 0.335), fire * (1.0 + k * 0.32), k * 20 + t * 120, veil);
    const side = dir.clone().cross(V(0, 1, 0)).normalize(), up = side.clone().cross(dir).normalize();
    for (let k = 0; k < 14; k++) { // twin helix around the beam
      const h = (t * 1.3 + k / 14) % 1, a = (k % 2) * Math.PI + h * 11 - t * 7, r = 0.6 + h * 0.75;
      cube(fx, 23 + k, mouth.clone().addScaledVector(dir, h).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r), 0.24 * fire * Math.sin(h * Math.PI), Q(t * 300, k * 40, 45));
    }
    for (let k = 0; k < STONE; k++) {
      const a = k * 2.4 + t * 2, h = (t * 1.9 + k * 0.618) % 1;
      stone(fx, k, end.clone().add(V(Math.cos(a) * h * 2.5, Math.sin(h * Math.PI) * 1.7, Math.sin(a) * h * 2.5)), 0.42 * fire * (1 - h * 0.7), Q(h * 360, a / rad, 45));
    }
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU, r = 1.0 + ((t * 2.4) % 1) * 1.6;
      cube(fx, 37 + k, end.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)), [0.2 * fire, 0.14 * fire, r * 0.6], Q(0, -a / rad, 0));
    }
  }
  return { p, fx };
}

const METEORS = [[-4.6, 3.6, 1.0], [4.4, 4.2, 1.25], [-6.2, -0.8, 1.55], [6.0, 0.2, 1.8], [0.3, 6.4, 2.05], [-2.4, -5.6, 2.35]];
function meteor(t) {
  const p = poser(), fx = [];
  const call = pulse(t, 0.15, 0.85, 2.95, 3.35), slam = pulse(t, 3.25, 3.5, 3.65, 4.3);
  const hold = V(0, 3.0, 0.9).multiplyScalar(call); // rears up on its hind legs
  const paw = (k) => hold.clone().add(V(0, 0.25 * call * Math.sin(t * 7 + k), 0));
  act(p, { phase: t * 2.8, flap: 7, pitch: 38 * call - 6 * slam, arch: 4 * call, lift: 0.1 * call - 0.35 * slam, neck: -30 * call - 16 * slam, head: -4 * call + 10 * slam + shake(t, 43, 1.4 * call),
    jaw: 25 * call, spread: 15 * call - 8 * slam, sweep: -6 * call + 8 * slam, tail: 7 * call, feet: { fore_l: paw(0), fore_r: paw(2.4) } });
  METEORS.forEach(([x, z, go], i) => {
    const h = (t - go) / 0.75, sky = V(x + 3.4, 13, z - 2.4), ground = V(x, 0.3, z), back = sky.clone().sub(ground).normalize();
    // the mark on the ground warns before impact
    const mark = pulse(t, go - 0.35, go, go + 0.7, go + 0.85);
    if (mark > 0) for (let k = 0; k < 2; k++) cube(fx, i * 2 + k, V(x, 0.09, z), [1.9 * mark, 0.06, 0.16 * mark], Q(0, 45 + k * 90 + t * 60, 0));
    if (h >= 0 && h < 1) {
      const c = sky.clone().lerp(ground, h * h);
      stone(fx, i * 2, c, 1.25, Q(t * 420, t * 260, 45));
      stone(fx, i * 2 + 1, c, 1.05, Q(t * 300, 45, t * 380));
      bar(fx, 12 + i, c, c.clone().addScaledVector(back, 1 + 4.2 * h), 0.5, 45);
      bar(fx, i * 2, c.clone().addScaledVector(back, 0.2), c.clone().addScaledVector(back, 1 + 5.4 * h), 1.15, 0, veil);
    }
    const boom = (t - go - 0.75) / 0.7;
    if (boom >= 0 && boom < 1) {
      const r = 0.5 + 2.1 * Math.sqrt(boom), f = 1 - boom;
      ring(fx, 18 + (i % 3) * 6, 6, V(x, 0.16, z), r, 0.4 * f, 0.26 * f, boom);
      for (let k = 0; k < 2; k++) stone(fx, i * 2 + k, V(x + (k ? 1 : -1) * 1.2 * boom, 0.3 + Math.sin(boom * Math.PI) * 1.8, z + 0.6 * boom), 0.95 * f, Q(boom * 260, k * 70, 45));
      veil(fx, i * 2 + 1, V(x, 1.5 * f, z), [1.9 * f, 3.0 * f + 0.05, 1.9 * f], Q(0, 45 + boom * 60, 0)); // its own cube: the trail must not tumble into it
    }
  });
  if (t >= 3.8) motes(fx, 0, 14, t / 4, smooth(3.9, 4.3, t));
  shock(fx, 30, (t - 3.45) / 0.85, 8);
  return { p, fx };
}

function nova(t) {
  const p = poser(), fx = [], HIT = 1.75;
  const crouch = pulse(t, 0, 0.35, 0.4, 0.62), rise = pulse(t, 0.4, 1.2, 1.35, HIT), impact = pulse(t, 1.6, HIT, 2.3, 3.3), cry = pulse(t, 1.95, 2.25, 2.8, 3.4);
  const air = smooth(0.45, 0.75, t) * (1 - smooth(1.55, HIT, t));
  act(p, { phase: t * 4, flap: 5 + 20 * air, lift: 4.3 * rise - 0.55 * crouch - 0.5 * impact, pitch: 24 * pulse(t, 0.4, 0.9, 1.0, 1.3) - 26 * pulse(t, 1.2, 1.5, 1.6, HIT + 0.05) + 5 * cry, air,
    fold: 20 * crouch + 20 * pulse(t, 1.1, 1.55, 1.7, 2.2), spread: 15 * cry, neck: -16 * impact - 6 * cry, head: 10 * impact - 16 * cry, jaw: 26 * cry, arch: 5 * cry, tail: 7 * cry });
  trails(fx, 0, p, 4.5 * pulse(t, 1.35, 1.6, 1.7, 1.95), V(0, 1, -0.25));
  if (air > 0) for (let k = 0; k < 14; k++) { // light gathers under the leap
    const h = smooth(0.5, 1.65, t), a = k * (TAU / 14) + h * 5, r = lerp(7, 0.6, h);
    cube(fx, 2 + k, V(Math.cos(a) * r, 0.2, Math.sin(a) * r), [0.14, 0.14, 1.5 * air], Q(0, -a / rad, 0));
  }
  if (t >= HIT && t < 3.65) {
    shock(fx, 16, (t - HIT) / 1.0, 9, 1.3);
    const up = smooth(HIT, HIT + 0.2, t) * (1 - smooth(2.95, 3.5, t));
    for (let k = 0; k < STONE; k++) { // crystals burst outward, two sizes
      const a = (k / STONE) * TAU + 0.2, r = k % 2 ? 4.7 : 6.1, tall = (k % 2 ? 2.7 : 4.2) * up;
      stone(fx, k, V(Math.cos(a) * r, tall * 0.4, Math.sin(a) * r), [0.72 * up, tall, 0.72 * up], Q(0, -a / rad, 0).multiply(Q(0, 45, 0)).multiply(Q(16, 0, -16)));
    }
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU + 0.45, r = 5.4, tall = 1.5 * up;
      cube(fx, 32 + k, V(Math.cos(a) * r, tall * 0.35, Math.sin(a) * r), [0.26 * up, tall, 0.26 * up], Q(0, -a / rad, 0).multiply(Q(0, 0, -30)));
    }
  }
  return { p, fx };
}

const HEX = Array.from({ length: 6 }, (_, i) => V(Math.cos(i * TAU / 6 + TAU / 12) * 6.3, 0, Math.sin(i * TAU / 6 + TAU / 12) * 6.3 - 0.6));
function array(t) {
  const p = poser(), fx = [], BURST = 3.4;
  const float = pulse(t, 0.35, 1.3, BURST + 0.5, 4.7), burst = pulse(t, BURST - 0.12, BURST + 0.1, BURST + 0.5, 4.4);
  act(p, { phase: t * 3.6, flap: 5 + 15 * float, lift: 1.9 * float, air: smooth(0.45, 1.0, t) * (1 - smooth(4.0, 4.5, t)), pitch: 16 * float, neck: 10 * float - 14 * burst, arch: 6 * burst,
    head: 6 * float - 18 * burst, jaw: 8 * float + 20 * burst, spread: 10 * burst, tail: 5 * float, tailSway: 7 });
  const fade = 1 - smooth(4.1, 4.65, t), g = (k, y) => HEX[k].clone().setY(y);
  if (t > 0.5 && fade > 0) {
    for (let k = 0; k < 6; k++) { // hexagram drawn stroke by stroke
      const d = smooth(0.55 + k * 0.09, 1.2 + k * 0.09, t);
      bar(fx, k, g(k, 0.1 + k * 0.01), g(k, 0.1 + k * 0.01).lerp(g((k + 2) % 6, 0.1 + k * 0.01), d), 0.17 * fade * (1 + 0.8 * burst));
    }
    ring(fx, 6, 18, V(0, 0.12, -0.6), 6.3 * smooth(0.5, 1.4, t), 0.2 * fade, 0.14 * fade, t * 0.4);
    for (let k = 0; k < 6; k++) {
      const go = 0.95 + k * 0.13, fly = smooth(go, go + 0.5, t), stab = smooth(go + 0.55, go + 0.72, t);
      const c = V(0, 6, -0.6).lerp(g(k, 7.4), fly).lerp(g(k, 0.8), stab);
      stone(fx, k * 2, c, [0.62 * fly * fade, 1.9 * fly * fade, 0.62 * fly * fade], Q(0, t * 200 + k * 60, 0));
      stone(fx, k * 2 + 1, c, [0.44 * fly * fade, 2.5 * fly * fade, 0.44 * fly * fade], Q(0, 45 + t * 200 + k * 60, 0));
      const shaft = smooth(go + 0.72, go + 1.0, t) * fade;
      if (shaft > 0.01) { // a thin bright core in a wide violet column, with rising rings
        bar(fx, 24 + k, g(k, 0.1), g(k, 0.1 + 11 * shaft), shaft * (0.26 + 0.4 * burst), 45);
        veil(fx, k, g(k, 5 * shaft), [shaft * (1.0 + 0.7 * burst), 10 * shaft, shaft * (1.0 + 0.7 * burst)], Q(0, t * 60, 0));
        for (let j = 0; j < 2; j++) cube(fx, 30 + k * 2 + j, g(k, 0.6 + ((t * 0.9 + k * 0.3 + j * 0.5) % 1) * 8), [1.35 * shaft, 0.09, 1.35 * shaft], Q(0, t * 160 + j * 45, 0));
      }
    }
    const core = pulse(t, BURST, BURST + 0.14, BURST + 0.45, 4.3), w = (t - BURST) / 0.9;
    if (core > 0) {
      const c = V(0, 0, -0.6);
      for (let k = 0; k < 2; k++) bar(fx, 42 + k, c.clone().setY(0.1), c.clone().setY(15), 0.8 * core, k * 45);
      for (let k = 0; k < 2; k++) veil(fx, 6 + k, c.clone().setY(7.5), [2.6 * core, 15, 2.6 * core], Q(0, k * 45 + t * 40, 0));
      ring(fx, 8, 4, c.clone().setY(0.5), 1 + 5 * w, 0.2 * core, 1.4 * core, w, veil);
    }
  } else motes(fx, 0, 14, t / 4, smooth(4.6, 5, t));
  return { p, fx };
}
const CLIPS = [['idle', 4, true, idle], ['glide', 2, true, glide], ['roar', 3, false, roar], ['spawn', 5.7, false, spawn],
  ['breath', 3.9, false, breath], ['meteor', 4.4, false, meteor], ['nova', 3.8, false, nova], ['array', 5, false, array]];

// ------------------------------------------------------------------ bake to 10 Hz keyframes
const RATE = 10;
const round = (v) => +v.toFixed(4);
// The Java Transform rejects a zero scale, so a "hidden" cube is shrunk to a millimetre instead.
const solid = (v) => round(Math.max(v, 0.001));
function frame(build, t, loop, D) {
  const { p, fx } = build(t);
  pool.forEach((id, i) => p.state.set(id, fx[i] ?? { pos: V(0, 3, 0), rot: Q(), scale: V() }));
  return p.state;
}
/** Hidden cubes wait where they will next appear, so they never streak across the arena while growing. */
function parkHidden(frames, id) {
  let next = null;
  for (let i = frames.length - 1; i >= 0; i--) {
    const s = frames[i].get(id);
    if (s.scale.lengthSq() > 0) next = s;
    else if (next) frames[i].set(id, { pos: next.pos.clone(), rot: next.rot.clone(), scale: V(0, 0, 0) });
  }
  let prev = null;
  for (const f of frames) {
    const s = f.get(id);
    if (s.scale.lengthSq() > 0) prev = s;
    else if (prev && !frames.slice(frames.indexOf(f)).some((g) => g.get(id).scale.lengthSq() > 0)) f.set(id, { pos: prev.pos.clone(), rot: prev.rot.clone(), scale: V(0, 0, 0) });
  }
}
/** Drop keys that linear interpolation already reproduces. */
function thin(keys, channel) {
  const out = [keys[0]];
  for (let i = 1; i < keys.length - 1; i++) {
    const a = out.at(-1), b = keys[i], c = keys[i + 1];
    const u = (b.t - a.t) / (c.t - a.t);
    let same;
    if (channel === 'ROTATION') {
      const q = new Quaternion(...a.value).slerp(new Quaternion(...c.value), u);
      same = Math.abs(q.dot(new Quaternion(...b.value))) > 0.9999995;
    } else same = b.value.every((v, k) => Math.abs(lerp(a.value[k], c.value[k], u) - v) < 0.0008);
    if (!same) out.push(b);
  }
  out.push(keys.at(-1));
  return out;
}

const clips = CLIPS.map(([name, D, loop, build]) => {
  const count = Math.round(D * RATE);
  const frames = Array.from({ length: count + 1 }, (_, i) => frame(build, loop && i === count ? 0 : i / RATE));
  pool.forEach((id) => parkHidden(frames, id));
  if (loop) pool.forEach((id) => frames[count].set(id, frames[0].get(id)));
  const tracks = [];
  for (const b of bones) {
    const series = [
      ['TRANSLATION', (s) => s.pos.toArray().map(round), b.local.pos.toArray()],
      ['ROTATION', (s) => s.rot.toArray().map(round), b.local.rot.toArray()],
      ['SCALE', (s) => s.scale.toArray().map(solid), b.local.scale.toArray().map(solid)],
    ];
    for (const [channel, read, base] of series) {
      const keys = frames.map((f, i) => ({ t: round(i / RATE), value: read(f.get(b.id)) }));
      // a bone without a track falls back to the bind pose, so only tracks that differ from it are stored
      const constantRest = keys.every((k) => k.value.every((v, j) => Math.abs(v - base[j]) < 0.0006));
      if (constantRest) continue;
      tracks.push({ bone: b.id, channel, keys: thin(keys, channel) });
    }
  }
  return { schemaVersion: 1, id: 'is7mc:tinh_long_' + name, durationSeconds: D, loop, tracks, events: [] };
});

// bind pose of the pool = first idle frame, so Studio and a clip-less viewer show the halo
const bind = frame((t) => idle(t), 0);
for (const b of bones) if (pool.includes(b.id)) b.local = bind.get(b.id);

const model = {
  schemaVersion: 1, id: 'is7mc:tinh_long', displayName: 'Tinh Long - Ke Nuot Sao',
  units: 'block', basis: 'engine_y_up_z_forward',
  bones: bones.map((b) => ({ id: b.id, parent: b.parent, pivot: b.local.pos.toArray().map(round), rotation: b.local.rot.toArray().map(round), scale: b.local.scale.toArray().map(solid) })),
  parts: parts.map((p) => {
    const isFar = p.lod === 'base' && (
      p.id.endsWith('_wide') || p.id.endsWith('_tall') || p.id.endsWith('_skull') || p.id.endsWith('_muzzle')
      || p.id.endsWith('_bar') || p.id.endsWith('_arm') || p.id.endsWith('_paw') || p.id.includes('_sail0_2')
      || p.id.includes('_sail1_2') || p.id.includes('_sail2_2') || p.id.includes('_ray0a') || p.id.includes('_ray1a')
      || p.id.includes('_horn0') || p.id.includes('_horn1') || p.id.endsWith('_heart') || p.id.endsWith('_gem')
    );
    return { id: p.id, bone: p.bone, type: 'block', blockState: 'minecraft:' + p.block, translation: p.center.map(round), rotation: p.q.toArray().map(round), scale: p.size.map(round), origin: 'center', lodGroup: p.lod, ...(isFar ? { far: true } : {}) };
  }),
  animations: clips.map((c) => c.id),
};

assert.equal(new Set(parts.map((p) => p.id)).size, parts.length, 'duplicate part id');
assert.equal(new Set(bones.map((b) => b.id)).size, bones.length, 'duplicate bone id');
assert(bones.length <= 128, 'bones ' + bones.length);

const json = (v) => strToU8(JSON.stringify(v) + '\n');
const save = (f, d) => writeFileSync(new URL('../../assets/' + f, import.meta.url), d);
const entries = { 'manifest.json': json({ formatVersion: 1, modelId: model.id, modelPath: 'model.json' }), 'model.json': json(model) };
save('models/tinh_long.json', strToU8(JSON.stringify(model, null, 1) + '\n'));
for (const c of clips) {
  const path = 'animations/' + c.id.split(':')[1] + '.json';
  entries[path] = json(c);
  assert(entries[path].length < 2_000_000, path + ' too large');
  save(path, entries[path]);
}
save('archives/tinh_long.ldpet', zipSync(entries, { level: 9, mtime: new Date(2000, 0, 1) }));
const base = parts.filter((p) => p.lod === 'base').length;
console.log(`tinh_long: ${bones.length} bones, ${parts.length} parts (${bodyParts} body + ${parts.length - bodyParts} effect), base ${base}, ${clips.length} clips`);
for (const c of clips) console.log(`  ${c.id}  ${c.durationSeconds}s  tracks ${c.tracks.length}  ${(entries['animations/' + c.id.split(':')[1] + '.json'].length / 1024) | 0} KiB`);
