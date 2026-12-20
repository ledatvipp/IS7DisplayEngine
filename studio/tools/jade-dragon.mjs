// Majestic 3D Coiled Jade Dragon (Thanh Long) in hundredths of a block. +Z points toward the muzzle.
import { CatmullRomCurve3, Euler, Quaternion, Vector3 } from 'three';
import { strToU8, zipSync } from 'fflate';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const jade = 'emerald_block', mint = 'oxidized_copper', dark = 'dark_prismarine', aqua = 'prismarine_bricks';
const cream = 'smooth_sandstone', ivory = 'bone_block', gold = 'gold_block';
const rad = Math.PI / 180;
const turn = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * rad, y * rad, z * rad, 'YXZ'));
const blocks = (v) => v.map((n) => n / 100);
const bones = [], parts = [];

function joint(id, parent, pivot, q = turn()) {
  bones.push({ id, parent, pivot: blocks(pivot), rotation: q.toArray(), scale: [1, 1, 1] });
  return id;
}
function box(bone, label, material, center, size, q = turn(), lodGroup = 'base') {
  parts.push({
    id: bone + '_' + label, bone, type: 'block', blockState: 'minecraft:' + material,
    translation: blocks(center), rotation: q.toArray(), scale: blocks(size), origin: 'center', lodGroup,
  });
}
function beam(bone, label, material, a, b, width, height = width, lod = 'base') {
  const mid = new Vector3(...a).lerp(new Vector3(...b), 0.5);
  const axis = new Vector3(...b).sub(new Vector3(...a));
  const yaw = Math.atan2(axis.x, axis.z) / rad;
  const pitch = -Math.atan2(axis.y, Math.hypot(axis.x, axis.z)) / rad;
  box(bone, label, material, mid.toArray(), [width, height, axis.length() + Math.min(width, height) * 0.52], turn(pitch, yaw), lod);
}
function segmentQuat(dx, dy, dz) {
  // Orient local -Z along the chord direction (dx, dy, dz) so every spine vertebra flows smoothly in 3D!
  const fwdX = -dx, fwdY = -dy, fwdZ = -dz;
  const yaw = Math.atan2(fwdX, fwdZ) / rad;
  const pitch = -Math.atan2(fwdY, Math.hypot(fwdX, fwdZ)) / rad;
  return { yaw, pitch, q: turn(pitch, yaw) };
}

const root = joint('root', undefined, [0, 0, 0]);
const head = joint('head', root, [0, 84, 98], turn(2, 16));
bones.at(-1).scale = [0.94, 0.94, 0.94];
box(head, 'skull', mint, [0, 1, 0], [39, 31, 37]);
box(head, 'bridge', mint, [0, -3, 25], [26, 15, 26]);
box(head, 'nose', jade, [0, -4, 40], [28, 13, 13]);
box(head, 'palate', cream, [0, -11, 28], [24, 5, 35]);
const jaw = joint('jaw', head, [0, -12, 5], turn(20));
box(jaw, 'hinge', cream, [0, -2, 4], [25, 13, 14]);
box(jaw, 'mandible', cream, [0, -4, 21], [20, 6, 38]);
box(jaw, 'chin', cream, [0, -3, 38], [22, 8, 8]);

// Smooth Catmull-Rom 3D helical Shenron coil resampled uniformly by arc length -> 22 silky vertebrae!
const controlPoints = [
  new Vector3(0, 82, 90),
  new Vector3(14, 75, 68),
  new Vector3(32, 60, 44),
  new Vector3(36, 40, 20),
  new Vector3(22, 22, 0),
  new Vector3(-6, 20, -14),
  new Vector3(-32, 34, -30),
  new Vector3(-40, 54, -48),
  new Vector3(-24, 70, -66),
  new Vector3(2, 74, -82),
  new Vector3(24, 62, -98),
  new Vector3(26, 47, -116),
  new Vector3(8, 49, -132),
  new Vector3(-8, 66, -142),
];
const coilCurve = new CatmullRomCurve3(controlPoints, false, 'centripetal', 0.5);
const SPINE_SEGMENTS = 22;
const sampledPts = coilCurve.getSpacedPoints(SPINE_SEGMENTS);
function widthAt(u) {
  // Gentle continuous taper: thick majestic torso, smoothly tapering into a whip-like tail.
  if (u < 0.35) return 32.5 - u * 4.0;
  const t = (u - 0.35) / 0.65;
  return 31.1 - Math.pow(t, 1.38) * 19.6;
}
const stations = sampledPts.map((p, idx) => [p.x, p.y, p.z, widthAt(idx / SPINE_SEGMENTS)]);

const spine = [];
let parent = root, pivot = [stations[0][0], stations[0][1], stations[0][2]], lastQ = turn();
for (let i = 0; i < stations.length - 1; i++) {
  const [x0, y0, z0, w0] = stations[i];
  const [x1, y1, z1, w1] = stations[i + 1];
  const w = (w0 + w1) * 0.5;
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const length = Math.hypot(dx, dy, dz);
  const { q: worldQ } = segmentQuat(dx, dy, dz);
  const localQ = lastQ.clone().invert().multiply(worldQ);
  const id = joint('spine_' + i, parent, pivot, localQ);
  spine.push({ id, worldQ, length, w });
  const d = w / 32;
  // Micro-layered anti-z-fighting offset (0.45% block — invisible as a step, eliminates overlapping face tearing!)
  const zf = (i % 2 === 0 ? 0.45 : -0.45) * d;
  // Cohesive smooth jade gradient: mint collar -> pure emerald body -> deep prismarine tail fade
  const scaleMat = i < 2 ? mint : (i >= 18 ? aqua : jade);
  const ridgeMat = i < 2 ? mint : (i >= 16 ? mint : jade);
  box(id, 'scale', scaleMat, [0, 3.0 * d, -length / 2], [w + zf, 19.0 * d + zf * 0.7, length + 9.2 * d]);
  box(id, 'ridge', ridgeMat, [0, 12.2 * d + zf * 0.5, -length / 2], [w * 0.72 - zf * 0.5, 7.2 * d, length + 8.8 * d]);
  box(id, 'belly', cream, [0, -8.4 * d - zf * 0.5, -length / 2], [w * 0.76 + zf * 0.5, 10.2 * d, length + 10.0 * d]);
  pivot = [0, 0, -length];
  parent = id;
  lastQ = worldQ;
}

// Majestic fanned golden tail plume whipping dynamically
const fan = joint('fan', parent, pivot, turn(36, 0, 0));
for (const k of [-1, 0, 1]) {
  const z = k === 0 ? -44 : -34;
  beam(fan, 'plume_' + (k + 1), gold, [0, 0, 2], [k * 5, k * 14, z * 0.6], 8.5, 7.5);
  beam(fan, 'tip_' + (k + 1), gold, [k * 5, k * 14, z * 0.56], [k * 8, k * 19 - 3, z], 7.5, 6.5);
}

// 4 articulated clawed dragon limbs locked cleanly onto the coiled flanks
for (const [index, fore] of [[4, true], [14, false]]) {
  const { id, worldQ, length, w } = spine[index];
  for (const s of [-1, 1]) {
    const limb = joint((fore ? 'front' : 'rear') + (s < 0 ? '_l' : '_r'), id, [s * (w / 2 - 4), -2, -length / 2], worldQ.clone().invert());
    const elbow = [s * 12, fore ? -10 : -16, fore ? -6 : -10];
    const heel = [s * 15, fore ? -20 : -34, fore ? 12 : 6];
    beam(limb, 'arm', mint, [0, 0, 0], elbow, 12, 13);
    beam(limb, 'wrist', jade, elbow, heel, 10, 10);
    box(limb, 'foot', jade, [s * 15, heel[1] - 1, heel[2] + 6], [14, 9, 17]);
    box(limb, 'cuff', gold, [s * 15, heel[1] - 2, heel[2] + 14], [15, 8, 5]);
    for (const t of [-1, 0, 1]) {
      beam(limb, 'talon_' + (t + 1), ivory, [s * 15 + t * 5, heel[1] - 2, heel[2] + 15],
        [s * 15 + t * 5.4, heel[1] - 9, heel[2] + (t === 0 ? 24 : 21)], 4, 5, t === 0 ? 'base' : 'detail');
    }
  }
}

// Paired royal dragon face features
for (const s of [-1, 1]) {
  const side = s < 0 ? 'l' : 'r';
  const face = (label, material, xyz, size, q, lod) => box(head, side + '_' + label, material, xyz, size, q, lod);
  face('nostril', 'black_concrete', [s * 8, -2, 46.6], [5, 5, 1.5]);
  face('socket', gold, [s * 14, 4, 17], [12, 11.5, 11]);
  face('eye', 'ochre_froglight', [s * 15.6, 4.4, 18.5], [10, 9, 10]);
  face('brow', mint, [s * 12, 11, 22], [26, 6, 8], turn(0, -s * 9, s * 19));
  face('fang', ivory, [s * 10, -15, 40], [3, 6, 3], turn(-8), 'detail');
  for (const z of [24, 31]) face('tooth_' + z, ivory, [s * 10, -14, z], [3, 4, 3], turn(), 'detail');
  for (const z of [22, 30, 38]) box(jaw, side + '_tooth_' + z, ivory, [s * 8, 0.6, z], [3, 5, 3], turn(), 'detail');
  face('cheek', jade, [s * 18, -2, 2], [7, 14, 26], turn(-8, -s * 7));
  for (let i = 0; i < 3; i++) {
    const y = 10 - i * 10;
    beam(head, side + '_mane_' + i, i === 1 ? jade : mint, [s * 19, y, 7], [s * 24, y + 9, -21 + i * 4], 6, 7, 'detail');
  }
  beam(head, side + '_ear', jade, [s * 15, 10, -10], [s * 24, 21, -35], 9, 8, 'detail');
  beam(head, side + '_ear_tip', gold, [s * 24, 21, -35], [s * 27, 24, -43], 7, 6, 'detail');
  beam(head, side + '_horn_base', gold, [s * 11, 14, 10], [s * 12, 21, 6], 9);
  beam(head, side + '_antler', ivory, [s * 12, 21, 6], [s * 13, 31, -2], 7);
  beam(head, side + '_branch', ivory, [s * 13, 31, -2], [s * 16, 35, -29], 7);
  beam(head, side + '_tip', ivory, [s * 16, 34, -29], [s * 16, 46, -29], 7);
  beam(head, side + '_prong', ivory, [s * 14, 32, -12], [s * 14, 40, -12], 6, 6, 'detail');
  beam(head, side + '_fork', ivory, [s * 13, 31, -2], [s * 20, 34, 1], 6, 6, 'detail');
  const whisker = joint('whisker_' + side, head, [s * 11, -7, 33]);
  const curve = [
    [0, 0, 0],
    [s * 10, 3, 4],
    [s * 22, 5, 0],
    [s * 31, -5, -7],
    [s * 38, -13, -15],
    [s * 49, -11, -22],
    [s * 54, -2, -26],
  ];
  for (let i = 1; i < curve.length; i++) {
    beam(whisker, 'curl_' + i, i >= 5 ? gold : gold, curve[i - 1], curve[i], 2.4 - i * 0.14, 2.4 - i * 0.14, i <= 2 ? 'base' : 'detail');
  }
  beam(fan, side + '_feather', gold, [0, 0, 0], [s * 12, 2, -32], 6.5, 6, 'detail');
}
box(head, 'throat', dark, [0, -11, -4], [32, 12, 26]);
box(head, 'crown', jade, [0, 15, 0], [14, 7, 31], turn(9));
box(head, 'brow_bridge', jade, [0, 5, 19], [12, 12, 10]);
box(head, 'lip', mint, [0, -9, 41], [29.5, 4, 12]);
box(jaw, 'beard', mint, [0, -7, 24], [13, 5, 18], turn(6), 'detail');
for (const i of [0, 2, 4, 6, 8, 10, 12, 14, 16, 18]) {
  const { id, w, length } = spine[i], d = w / 32;
  beam(id, 'crest', gold, [0, 14.5 * d, -length / 2 + 2.5 * d], [0, 25 * d, -length / 2 - 4 * d], 6.0 * d, 6.0 * d, 'detail');
  beam(id, 'crest_tip', gold, [0, 24 * d, -length / 2 - 4 * d], [0, 25 * d, -length / 2 - 12 * d], 4.8 * d, 4.8 * d, 'detail');
}

// Deeper traveling 3D sinusoidal undulation + lively tail fan whip!
function animate(name, durationSeconds, amplitude) {
  const action = name === 'roar';
  const tracks = [];
  function track(bone, sample, channel = 'ROTATION') {
    const keys = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      const value = sample(2 * Math.PI * t);
      return { t: t * durationSeconds, value: channel === 'ROTATION' ? value.toArray() : blocks(value) };
    });
    tracks.push({ bone, channel, keys });
  }
  const lift = (t) => (1 - Math.cos(t)) * 0.5;
  const wave = (t, i) => Math.sin(t - i * 0.40) + Math.sin(i * 0.40);
  const orient = (t, i) => {
    if (i < 0) return turn();
    return spine[i].worldQ.clone().multiply(turn(amplitude * 0.92 * wave(t, i), amplitude * 0.78 * wave(t, i + 2)));
  };
  track(root, (t) => [0, action ? 8 * lift(t) : 3.5 * Math.sin(t), 0], 'TRANSLATION');
  track(head, (t) => turn(2 + (action ? -16 * lift(t) : amplitude * 0.7 * Math.sin(t)), 16 + 6 * Math.sin(t)));
  track(jaw, (t) => turn(20 + (action ? 30 * lift(t) ** 2 : 3.5 * Math.sin(t))));
  for (const side of ['l', 'r']) {
    const sign = side === 'l' ? -1 : 1;
    track('whisker_' + side, (t) => turn(0, sign * 7 * Math.sin(t), sign * 9 * Math.sin(t)));
    for (const nm of ['front', 'rear']) {
      const id = nm + '_' + side;
      const bind = new Quaternion(...bones.find((b) => b.id === id).rotation);
      track(id, (t) => bind.clone().multiply(turn(sign * amplitude * 1.6 * Math.sin(t) * (nm === 'front' ? 1 : -1))));
    }
  }
  spine.forEach(({ id }, i) => track(id, (t) => orient(t, i - 1).invert().multiply(orient(t, i))));
  track(fan, (t) => turn(
    36 + 14 * (Math.sin(t - 4.0) - Math.sin(-4.0)),
    18 * (Math.sin(t - 3.6) - Math.sin(-3.6)),
    12 * (Math.cos(t - 3.2) - Math.cos(-3.2)),
  ));
  return { schemaVersion: 1, id: 'is7mc:jade_dragon_' + name, durationSeconds, loop: !action, tracks, events: [] };
}

const clips = [animate('idle', 3.4, 3.8), animate('glide', 2.2, 7.5), animate('roar', 1.8, 4.5)];
const model = {
  schemaVersion: 1, id: 'is7mc:jade_dragon', displayName: 'Jade Dragon (Coiled)',
  units: 'block', basis: 'engine_y_up_z_forward', bones, parts, animations: clips.map((c) => c.id),
};
const encode = (v) => strToU8(JSON.stringify(v, (_, x) => (typeof x === 'number' ? +x.toFixed(7) : x), 2) + '\n');
const save = (f, d) => writeFileSync(new URL('../../assets/' + f, import.meta.url), d);
assert.equal(new Set(parts.map((p) => p.id)).size, parts.length);
const entries = { 'manifest.json': encode({ formatVersion: 1, modelId: model.id, modelPath: 'model.json' }), 'model.json': encode(model) };
save('models/jade_dragon.json', entries['model.json']);
for (const c of clips) {
  const p = 'animations/' + c.id.split(':')[1] + '.json';
  entries[p] = encode(c);
  save(p, entries[p]);
}
save('archives/jade_dragon.ldpet', zipSync(entries, { level: 6, mtime: new Date(2000, 0, 1) }));
console.log('jade_dragon (coiled):', bones.length, 'bones', parts.length, 'parts', clips.length, 'clips');
