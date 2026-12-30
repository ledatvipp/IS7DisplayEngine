// 4 Original Colossal .ldpet Models for BoxMine IS7MC (v1):
//   1. is7mc:void_halo_dragon      (Hư Không Tổ Long)   — towering 260° crescent-halo blackstone/amethyst/gold dragon
//   2. is7mc:solar_emperor_dragon  (Thái Dương Hoàng Long) — rising diagonal S-spiral gilded-crimson sun dragon
//   3. is7mc:astral_frost_dragon   (Băng Tinh Cự Long)   — wide-winged crystalline frost wyrm
//   4. is7mc:celestial_white_tiger (Bạch Hổ Thánh Tôn)   — armored sacred white tiger with wind ribbons
// All coordinates authored in hundredths of a block. +Z forward, +Y up.
import { CatmullRomCurve3, Euler, Quaternion, Vector3 } from 'three';
import { strToU8, zipSync } from 'fflate';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const rad = Math.PI / 180;
const turn = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * rad, y * rad, z * rad, 'YXZ'));
const blocks = (v) => v.map((n) => n / 100);
const encode = (v) => strToU8(JSON.stringify(v, (_, x) => (typeof x === 'number' ? +x.toFixed(7) : x), 2) + '\n');
const save = (rel, data) => writeFileSync(new URL('../../assets/' + rel, import.meta.url), data);

function makeBuilder(id, displayName) {
  const bones = [];
  const parts = [];
  function joint(boneId, parent, pivot, q = turn(), scale = [1, 1, 1]) {
    bones.push({ id: boneId, parent, pivot: blocks(pivot), rotation: q.toArray(), scale });
    return boneId;
  }
  function box(bone, label, material, center, size, q = turn(), lodGroup = 'base', far = false) {
    const part = {
      id: `${bone}_${label}`,
      bone,
      type: 'block',
      blockState: 'minecraft:' + material,
      translation: blocks(center),
      rotation: q.toArray(),
      scale: blocks(size),
      origin: 'center',
      lodGroup,
    };
    if (far && lodGroup === 'base') part.far = true;
    parts.push(part);
  }
  function beam(bone, label, material, a, b, width, height = width, lod = 'base', overlap = 0.62, far = false) {
    const va = new Vector3(...a), vb = new Vector3(...b);
    const mid = va.clone().lerp(vb, 0.5);
    const axis = vb.clone().sub(va);
    const yaw = Math.atan2(axis.x, axis.z) / rad;
    const pitch = -Math.atan2(axis.y, Math.hypot(axis.x, axis.z)) / rad;
    box(bone, label, material, mid.toArray(), [width, height, axis.length() + Math.min(width, height) * overlap], turn(pitch, yaw), lod, far);
  }
  function segQ(dx, dy, dz) {
    const yaw = Math.atan2(-dx, -dz) / rad;
    const pitch = -Math.atan2(-dy, Math.hypot(-dx, -dz)) / rad;
    return turn(pitch, yaw);
  }
  function exportModel(slug, clips) {
    assert.equal(new Set(bones.map((b) => b.id)).size, bones.length, `${slug}: duplicate bone`);
    assert.equal(new Set(parts.map((p) => p.id)).size, parts.length, `${slug}: duplicate part`);
    assert(bones.length <= 64, `${slug}: too many bones (${bones.length})`);
    assert(parts.length <= 200, `${slug}: too many parts (${parts.length})`);
    const model = {
      schemaVersion: 1,
      id,
      displayName,
      units: 'block',
      basis: 'engine_y_up_z_forward',
      bones,
      parts,
      animations: clips.map((c) => c.id),
    };
    const entries = {
      'manifest.json': encode({ formatVersion: 1, modelId: model.id, modelPath: 'model.json' }),
      'model.json': encode(model),
    };
    save(`models/${slug}.json`, entries['model.json']);
    for (const c of clips) {
      const p = `animations/${c.id.split(':')[1]}.json`;
      entries[p] = encode(c);
      save(p, entries[p]);
    }
    const zip = zipSync(entries, { level: 6, mtime: new Date(2000, 0, 1) });
    save(`archives/${slug}.ldpet`, zip);
    const baseCount = parts.filter((p) => p.lodGroup === 'base').length;
    const farCount = parts.filter((p) => p.lodGroup === 'base' && p.far === true).length;
    console.log(`${slug}: ${bones.length} bones | ${farCount} far / ${baseCount} base / ${parts.length} full parts | ${zip.length}B`);
  }
  return { bones, parts, joint, box, beam, segQ, exportModel };
}

function makeTrack(tracks, bone, durationSeconds, sample, channel = 'ROTATION', samples = 24) {
  tracks.push({
    bone,
    channel,
    keys: Array.from({ length: samples + 1 }, (_, i) => {
      const u = i / samples;
      const v = sample(2 * Math.PI * u);
      return { t: u * durationSeconds, value: channel === 'ROTATION' ? v.toArray() : blocks(v) };
    }),
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// 1. HƯ KHÔNG TỔ LONG — is7mc:void_halo_dragon
// Towering 260° vertical-tilted crescent halo coil inspired by TuTienCore's
// Hỗn Độn Tổ Long, upgraded with smoother Catmull-Rom curve, glowing crying
// obsidian under-scales, 4 ornate gold bands, amethyst dorsal crystal crests,
// and a cradled Void Star Pearl held right beneath the jaw/chest.
// ══════════════════════════════════════════════════════════════════════════════
function buildVoidHaloDragon() {
  const b = makeBuilder('is7mc:void_halo_dragon', 'Void Halo Dragon');
  const dark = 'polished_blackstone', slate = 'deepslate_bricks', cry = 'crying_obsidian';
  const purple = 'purple_concrete', ame = 'amethyst_block', gold = 'gold_block', rawGold = 'raw_gold_block';
  const belly = 'gilded_blackstone', pearl = 'pearlescent_froglight', ivory = 'bone_block';

  const root = b.joint('root', undefined, [0, 0, 0]);

  // Dramatic 260° vertical crescent halo tilted slightly for depth!
  // Starts high-front at head [0, 215, 22], sweeps down the right side, curls across bottom [0, 28, -28],
  // then whips dramatically up the left side into a towering crescent tail!
  const controlPts = [
    new Vector3(0, 206, 20),
    new Vector3(44, 198, 2),
    new Vector3(84, 162, -16),
    new Vector3(96, 108, -26),
    new Vector3(72, 56, -24),
    new Vector3(22, 28, -14),
    new Vector3(-34, 30, -8),
    new Vector3(-80, 58, -14),
    new Vector3(-102, 108, -24),
    new Vector3(-92, 160, -28),
    new Vector3(-62, 192, -18),
  ];
  const curve = new CatmullRomCurve3(controlPts, false, 'centripetal', 0.5);
  const SEGS = 14;
  const pts = curve.getSpacedPoints(SEGS);
  const widthAt = (u) => {
    if (u < 0.45) return 31 - u * 4;
    const t = (u - 0.45) / 0.55;
    return 29.2 - Math.pow(t, 1.35) * 17.5;
  };

  const spine = [];
  const haloCenter = new Vector3(0, 118, -16);
  let parent = root, pivot = [pts[0].x, pts[0].y, pts[0].z], lastQ = turn();
  for (let i = 0; i < SEGS; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const w = (widthAt(i / SEGS) + widthAt((i + 1) / SEGS)) * 0.5 + 3;
    const len = p0.distanceTo(p1);
    const worldQ = b.segQ(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
    const id = b.joint('spine_' + i, parent, pivot, lastQ.clone().invert().multiply(worldQ));
    spine.push({ id, worldQ, len, w });
    const d = w / 30;
    const zf = (i % 2 === 0 ? 0.5 : -0.5) * d;
    const scaleMat = i % 3 === 1 ? cry : (i % 2 === 0 ? dark : slate);
    b.box(id, 'scale', scaleMat, [0, 3 * d, -len / 2], [w + zf, 21 * d + zf * 0.6, len + 20 * d], turn(), 'base', true);
    b.box(id, 'belly', belly, [0, -8.5 * d - zf * 0.5, -len / 2], [w * 0.8 + zf * 0.5, 11.5 * d, len + 20 * d], turn(), 'base', true);
    // Compute outward radial direction from halo center so EVERY dorsal spike flares OUTWARD!
    if (i < 13) {
      const midWorld = p0.clone().lerp(p1, 0.5);
      const outWorld = midWorld.clone().sub(haloCenter);
      outWorld.z *= 0.25;
      outWorld.normalize();
      const outLocal = outWorld.clone().applyQuaternion(worldQ.clone().invert());
      const a = outLocal.clone().multiplyScalar(8 * d);
      const tip = outLocal.clone().multiplyScalar(32 * d).add(new Vector3(0, 0, -len * 0.35));
      b.beam(id, 'crest', i % 3 === 0 ? purple : ame,
        [a.x, a.y, -len * 0.4 + a.z],
        [tip.x, tip.y, -len * 0.45 + tip.z],
        7.0 * d, 6.4 * d, i % 2 === 0 ? 'base' : 'detail');
    }
    // 5 ornate gilded cinch rings wrapping the dragon coil
    if (i === 1 || i === 4 || i === 7 || i === 10 || i === 12) {
      b.box(id, 'ring', gold, [0, 0, -len / 2], [w + 5.8, 26.5 * d, 7.6], turn(), 'detail');
      b.box(id, 'ring_gem', pearl, [0, 12.2 * d, -len / 2], [6.5 * d, 6.5 * d, 6.5 * d], turn(0, 0, 45), 'detail');
    }
    pivot = [0, 0, -len];
    parent = id;
    lastQ = worldQ;
  }

  // Towering curved amethyst-gold crescent tail spear
  const tailFan = b.joint('tail_fan', parent, pivot, turn(18, 0, 0));
  b.beam(tailFan, 'core', gold, [0, 0, 6], [0, 18, -42], 12, 9, 'base', 0.62, true);
  b.beam(tailFan, 'blade_l', ame, [0, 2, 2], [-22, 22, -36], 7.5, 6.0, 'base', 0.62, true);
  b.beam(tailFan, 'blade_r', ame, [0, 2, 2], [22, 22, -36], 7.5, 6.0, 'base', 0.62, true);
  b.box(tailFan, 'gem', pearl, [0, 15, -36], [12, 12, 12], turn(0, 0, 45), 'detail');
  b.box(tailFan, 'collar', rawGold, [0, 0, 0], [18, 17, 10], turn(), 'detail');

  // Majestic crowned head poised forward-down from the apex of the halo arc
  const head = b.joint('head', spine[0].id, [0, 4, 4], spine[0].worldQ.clone().invert().multiply(turn(10, 0, 0)));
  const headBind = spine[0].worldQ.clone().invert().multiply(turn(10, 0, 0));
  b.box(head, 'neck_bridge', dark, [0, -2, -6], [36, 30, 28], turn(), 'base', true);
  b.box(head, 'skull', dark, [0, 2, 10], [42, 32, 36], turn(), 'base', true);
  b.box(head, 'snout', slate, [0, -2, 34], [28, 16, 26], turn(), 'base', true);
  b.box(head, 'snout_ridge', gold, [0, 6.5, 34], [11, 5.5, 24], turn(-4), 'detail');
  b.box(head, 'nose', gold, [0, -3, 47], [29, 12, 10]);
  b.box(head, 'crown', ame, [0, 22, 10], [14, 15, 16], turn(-12), 'base', true);
  b.box(head, 'crown_gem', pearl, [0, 20, 20], [8, 8, 7], turn(0, 0, 45), 'detail');
  b.box(head, 'halo_fin_l', purple, [-20, 12, 2], [8, 22, 22], turn(-18, -22, 16), 'detail');
  b.box(head, 'halo_fin_r', purple, [20, 12, 2], [8, 22, 22], turn(-18, 22, -16), 'detail');

  // Cradled glowing Void Star Pearl directly anchored under the throat with gold prong frame (0 detached!)
  b.beam(head, 'cradle_l', gold, [-10, -12, 8], [-9, -30, 22], 3.8, 3.8, 'base', 0.62, true);
  b.beam(head, 'cradle_r', gold, [10, -12, 8], [9, -30, 22], 3.8, 3.8, 'base', 0.62, true);
  b.box(head, 'void_pearl', pearl, [0, -33, 24], [18, 18, 18], turn(25, 45, 25), 'base', true);
  b.box(head, 'pearl_ring', ame, [0, -33, 24], [22, 6, 22], turn(20, 0, -20), 'detail');

  const jaw = b.joint('jaw', head, [0, -10, 10], turn(20));
  b.box(jaw, 'hinge', dark, [0, -2, 6], [26, 10, 16], turn(), 'base', true);
  b.box(jaw, 'mandible', slate, [0, -4, 24], [22, 7.5, 34], turn(), 'base', true);
  b.box(jaw, 'beard', ame, [0, -9, 28], [9, 10, 14], turn(16), 'detail');

  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    b.box(head, `${side}_socket`, gold, [s * 15, 6, 24], [11.5, 11.5, 11]);
    b.box(head, `${side}_eye`, pearl, [s * 16.8, 6.2, 25.8], [8.5, 8.2, 9.2]);
    b.box(head, `${side}_brow`, ame, [s * 13, 13.5, 28], [26, 6, 8.5], turn(0, -s * 12, s * 22));
    b.beam(head, `${side}_cheek_fin`, ame, [s * 18, -2, 8], [s * 34, -8, -16], 5.6, 11.0, 'detail', 0.8);
    b.beam(head, `${side}_horn0`, gold, [s * 12, 16, 10], [s * 20, 38, -8], 7.5, 7.5, 'base', 0.62, true);
    b.beam(head, `${side}_horn1`, ame, [s * 19, 36, -7], [s * 30, 58, -32], 6.0, 6.0, 'base', 0.62, true);
    b.beam(head, `${side}_fork`, gold, [s * 18, 32, -5], [s * 34, 42, 6], 4.4, 4.4, 'detail');
    b.beam(head, `${side}_prong`, purple, [s * 24, 46, -18], [s * 36, 60, -14], 4.0, 4.0, 'detail');
    b.box(jaw, `${side}_fang`, ivory, [s * 7.5, 2.5, 36], [3.5, 7, 3.5], turn(), 'detail');
    b.box(head, `${side}_ufang`, ivory, [s * 9.5, -11, 42], [3.2, 6.5, 3.2], turn(), 'detail');

    const whisker = b.joint(`whisker_${side}`, head, [s * 12, -5, 42]);
    const wc = [
      [0, 0, 0],
      [s * 12, 4, 5],
      [s * 26, 5, -2],
      [s * 38, -5, -12],
      [s * 46, -16, -22],
      [s * 58, -12, -32],
    ];
    for (let i = 1; i < wc.length; i++) {
      b.beam(whisker, `seg_${i}`, i <= 2 || i >= 5 ? gold : ame, wc[i - 1], wc[i], 3.0 - i * 0.2, 3.0 - i * 0.2, i <= 2 ? 'base' : 'detail');
    }
  }

  // 4 clawed limbs gripping wide symmetrically off the crescent flanks
  const legBinds = [];
  for (const [idx, fore] of [[2, true], [8, false]]) {
    const sp = spine[idx];
    for (const s of [-1, 1]) {
      const legId = `${fore ? 'front' : 'rear'}_${s < 0 ? 'l' : 'r'}`;
      const bindQ = sp.worldQ.clone().invert();
      const limb = b.joint(legId, sp.id, [s * (sp.w / 2 - 4), -2, -sp.len / 2], bindQ);
      legBinds.push({ id: legId, bindQ, fore, s });
      const elbow = [s * 18, -10, fore ? 12 : 4];
      const heel = [s * 24, -26, fore ? 26 : 16];
      b.beam(limb, 'arm', slate, [0, 0, 0], elbow, 12.5, 12.5, 'base', 0.62, true);
      b.beam(limb, 'fore', dark, elbow, heel, 10.5, 10.5, 'base', 0.62, true);
      b.box(limb, 'cuff', gold, [heel[0], heel[1] + 2, heel[2] + 3], [14.5, 5.5, 11], turn(), 'detail');
      b.box(limb, 'paw', dark, [heel[0], heel[1] - 1, heel[2] + 6], [14, 7.5, 14], turn(), 'base', true);
      for (const t of [-1, 0, 1]) {
        b.beam(limb, `claw_${t + 1}`, ivory,
          [heel[0] + t * 4.5, heel[1] - 2, heel[2] + 11],
          [heel[0] + t * 7.2, heel[1] - 9, heel[2] + (t === 0 ? 22 : 19)],
          3.8, 4.0, t === 0 ? 'base' : 'detail');
      }
    }
  }

  function animate(name, dur, amp) {
    const roar = name === 'roar';
    const tracks = [];
    const lift = (t) => (1 - Math.cos(t)) * 0.5;
    const wave = (t, i) => Math.sin(t - i * 0.45) + Math.sin(i * 0.45);
    const orient = (t, i) => (i < 0 ? turn() : spine[i].worldQ.clone().multiply(turn(amp * 0.72 * wave(t, i), amp * 0.65 * wave(t, i + 2))));

    makeTrack(tracks, root, dur, (t) => [0, roar ? 14 * lift(t) : 6 * Math.sin(t), 0], 'TRANSLATION');
    makeTrack(tracks, head, dur, (t) => headBind.clone().multiply(turn(roar ? -18 * lift(t) : amp * 0.6 * Math.sin(t), 6 * Math.sin(t))));
    makeTrack(tracks, jaw, dur, (t) => turn(20 + (roar ? 32 * lift(t) ** 2 : 5 * Math.sin(t))));
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'l' : 'r';
      makeTrack(tracks, `whisker_${side}`, dur, (t) => turn(4 * Math.sin(t * 2), s * 7 * Math.sin(t), s * 8 * Math.sin(t)));
    }
    spine.forEach(({ id }, i) => makeTrack(tracks, id, dur, (t) => orient(t, i - 1).invert().multiply(orient(t, i))));
    legBinds.forEach(({ id, bindQ, fore, s }) => {
      const ph = (fore ? 0 : Math.PI) + (s < 0 ? 0 : 0.7);
      makeTrack(tracks, id, dur, (t) => bindQ.clone().multiply(turn(roar && fore ? -34 * lift(t) : 10 * Math.sin(t + ph), 0, s * (roar && fore ? 8 * lift(t) : 5 * Math.sin(t + ph)))));
    });
    makeTrack(tracks, tailFan, dur, (t) => turn(18 + (roar ? 20 : 14) * Math.sin(t - 2.6), (roar ? 24 : 18) * Math.sin(t - 2.2)));
    return { schemaVersion: 1, id: `is7mc:void_halo_dragon_${name}`, durationSeconds: dur, loop: !roar, tracks, events: [] };
  }

  b.exportModel('void_halo_dragon', [animate('idle', 3.6, 3.0), animate('glide', 2.0, 5.5), animate('roar', 1.8, 4.2)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// 2. THÁI DƯƠNG HOÀNG LONG — is7mc:solar_emperor_dragon
// Dramatic rising diagonal S-Spiral Imperial Sun Dragon with radiant Sun-Halo
// mane crest, twin sweeping golden-crimson shoulder flame-fins & magma belly.
// ══════════════════════════════════════════════════════════════════════════════
function buildSolarEmperorDragon() {
  const b = makeBuilder('is7mc:solar_emperor_dragon', 'Solar Emperor Dragon');
  const gold = 'gold_block', rawGold = 'raw_gold_block', crimson = 'red_nether_bricks';
  const orange = 'orange_terracotta', yellow = 'yellow_terracotta', magma = 'magma_block';
  const glow = 'ochre_froglight', ivory = 'bone_block';

  const root = b.joint('root', undefined, [0, 0, 0]);
  const controlPts = [
    new Vector3(0, 198, 54),
    new Vector3(26, 178, 28),
    new Vector3(54, 140, 2),
    new Vector3(44, 96, -24),
    new Vector3(-6, 70, -34),
    new Vector3(-56, 56, -24),
    new Vector3(-66, 34, 4),
    new Vector3(-34, 24, 32),
    new Vector3(20, 32, 22),
    new Vector3(46, 54, -8),
    new Vector3(24, 82, -48),
    new Vector3(-24, 114, -70),
  ];
  const curve = new CatmullRomCurve3(controlPts, false, 'centripetal', 0.5);
  const SEGS = 14;
  const pts = curve.getSpacedPoints(SEGS);
  const widthAt = (u) => (u < 0.42 ? 31 - u * 5 : 28.9 - Math.pow((u - 0.42) / 0.58, 1.3) * 16.5);

  const spine = [];
  let parent = root, pivot = [pts[0].x, pts[0].y, pts[0].z], lastQ = turn();
  for (let i = 0; i < SEGS; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const w = (widthAt(i / SEGS) + widthAt((i + 1) / SEGS)) * 0.5;
    const len = p0.distanceTo(p1);
    const worldQ = b.segQ(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
    const id = b.joint('spine_' + i, parent, pivot, lastQ.clone().invert().multiply(worldQ));
    spine.push({ id, worldQ, len, w });
    const d = w / 30;
    const zf = (i % 2 === 0 ? 0.5 : -0.5) * d;
    const bodyMat = i % 2 === 0 ? crimson : orange;
    b.box(id, 'scale', bodyMat, [0, 3 * d, -len / 2], [w + zf, 20 * d + zf * 0.6, len + 18 * d], turn(), 'base', true);
    b.box(id, 'belly', i % 3 === 1 ? magma : rawGold, [0, -8.5 * d - zf * 0.5, -len / 2], [w * 0.8 + zf * 0.5, 11 * d, len + 18 * d], turn(), 'base', true);
    if (i < 13) {
      b.beam(id, 'crest', i % 2 === 0 ? gold : glow, [0, 12 * d, -len * 0.3], [0, 28 * d, -len * 0.85], 6.0 * d, 5.5 * d, i % 2 === 0 ? 'base' : 'detail');
    }
    if (i === 2 || i === 5 || i === 8 || i === 11) {
      b.box(id, 'ring', gold, [0, 0, -len / 2], [w + 5, 25 * d, 6.8], turn(), 'detail');
    }
    pivot = [0, 0, -len];
    parent = id;
    lastQ = worldQ;
  }

  // Forked Sun Banner Tail Plume + Solar Pearl
  const tailFan = b.joint('tail_fan', parent, pivot, turn(20, 0, 0));
  b.beam(tailFan, 'main', gold, [0, 0, 6], [0, 16, -40], 10, 8, 'base', 0.62, true);
  b.beam(tailFan, 'flame_l', orange, [0, 0, 2], [-20, 18, -32], 6.5, 5.5, 'base', 0.62, true);
  b.beam(tailFan, 'flame_r', orange, [0, 0, 2], [20, 18, -32], 6.5, 5.5, 'base', 0.62, true);
  b.box(tailFan, 'sun_orb', glow, [0, 14, -34], [12, 12, 12], turn(0, 0, 45), 'detail');

  // Sweeping gilded shoulder flame-wings (solid overlapping solar plumes!)
  const finBinds = [];
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    const sp = spine[2];
    const bindQ = sp.worldQ.clone().invert().multiply(turn(8, -s * 16, s * 14));
    const fin = b.joint(`fin_${side}`, sp.id, [s * (sp.w / 2 - 2), 6, -sp.len / 2], bindQ);
    finBinds.push({ id: `fin_${side}`, bindQ, s });
    b.box(fin, 'pauldron', gold, [s * 6, 2, 0], [16, 13, 18], turn(), 'base', true);
    b.beam(fin, 'ray_0', glow, [s * 6, 4, 2], [s * 60, 42, -10], 8.0, 6.6, 'base', 0.62, true);
    b.beam(fin, 'ray_1', gold, [s * 8, 2, -2], [s * 64, 18, -28], 7.0, 6.0, 'base', 0.62, true);
    b.beam(fin, 'ray_2', crimson, [s * 8, -2, -4], [s * 50, -6, -38], 6.6, 5.6, 'detail');
    b.box(fin, 'web_0', orange, [s * 24, 15, -10], [34, 4.8, 28], turn(14, s * 10, s * 28), 'base', true);
    b.box(fin, 'web_1', yellow, [s * 42, 19, -18], [32, 4.6, 26], turn(12, s * 8, s * 22), 'base', true);
    b.box(fin, 'web_2', glow, [s * 28, 3, -24], [30, 4.2, 24], turn(8, s * 6, s * 12), 'detail');
    b.beam(fin, 'plume_0', glow, [s * 30, 17, -14], [s * 56, 24, -40], 5.6, 4.0, 'detail', 0.9);
    b.beam(fin, 'plume_1', orange, [s * 46, 20, -18], [s * 72, 14, -42], 5.2, 3.8, 'detail', 0.9);
  }

  // Imperial Sun-Halo Dragon Head
  const head = b.joint('head', spine[0].id, [0, 4, 4], spine[0].worldQ.clone().invert().multiply(turn(12, -10, 0)));
  const headBind = spine[0].worldQ.clone().invert().multiply(turn(12, -10, 0));
  b.box(head, 'neck_bridge', crimson, [0, -2, -6], [36, 30, 28], turn(), 'base', true);
  b.box(head, 'skull', gold, [0, 2, 10], [42, 31, 36], turn(), 'base', true);
  b.box(head, 'snout', rawGold, [0, -2, 34], [28, 16, 26], turn(), 'base', true);
  b.box(head, 'nose', crimson, [0, -3, 47], [29, 12, 10]);
  b.box(head, 'crest', glow, [0, 22, 12], [12, 16, 14], turn(-10), 'base', true);
  // Radiant Sun-Halo spike crown circling behind the skull (anchored cleanly inside skull)
  for (let k = -2; k <= 2; k++) {
    const ang = k * 34 * rad;
    const x = Math.sin(ang) * 34;
    const y = 8 + Math.cos(ang) * 34;
    const isMajor = k === 0 || Math.abs(k) === 2;
    b.beam(head, `sunray_${k + 2}`, k % 2 === 0 ? glow : gold, [x * 0.28, 6 + (y - 6) * 0.28, 0], [x, y, -8], 5.6, 5.6, isMajor ? 'base' : 'detail', 0.62, isMajor);
  }

  const jaw = b.joint('jaw', head, [0, -10, 10], turn(20));
  b.box(jaw, 'hinge', crimson, [0, -2, 6], [26, 10, 16], turn(), 'base', true);
  b.box(jaw, 'mandible', orange, [0, -4, 24], [22, 7.5, 34], turn(), 'base', true);
  b.box(jaw, 'beard', glow, [0, -9, 26], [10, 11, 14], turn(16), 'detail');

  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    b.box(head, `${side}_socket`, crimson, [s * 15, 6, 24], [11.5, 11.5, 11]);
    b.box(head, `${side}_eye`, glow, [s * 16.8, 6.2, 25.8], [8.5, 8.2, 9.2]);
    b.box(head, `${side}_brow`, gold, [s * 13, 13.5, 28], [26, 6, 8.5], turn(0, -s * 10, s * 20));
    b.beam(head, `${side}_cheek_fin`, glow, [s * 18, -2, 8], [s * 34, -4, -14], 5.4, 10.5, 'detail', 0.8);
    b.beam(head, `${side}_horn0`, ivory, [s * 12, 16, 10], [s * 18, 38, -8], 7.0, 7.0, 'base', 0.62, true);
    b.beam(head, `${side}_horn1`, gold, [s * 18, 36, -7], [s * 28, 54, -30], 5.6, 5.6, 'base', 0.62, true);
    b.box(jaw, `${side}_fang`, ivory, [s * 7.5, 2.5, 36], [3.5, 7, 3.5], turn(), 'detail');

    const whisker = b.joint(`whisker_${side}`, head, [s * 12, -5, 42]);
    const wc = [[0, 0, 0], [s * 12, 4, 6], [s * 26, 5, -2], [s * 38, -6, -12], [s * 48, -14, -22]];
    for (let i = 1; i < wc.length; i++) {
      b.beam(whisker, `seg_${i}`, i % 2 === 0 ? glow : gold, wc[i - 1], wc[i], 2.9 - i * 0.2, 2.9 - i * 0.2, i <= 2 ? 'base' : 'detail');
    }
  }

  // 4 Imperial clawed limbs
  const legBinds = [];
  for (const [idx, fore] of [[3, true], [8, false]]) {
    const sp = spine[idx];
    for (const s of [-1, 1]) {
      const legId = `${fore ? 'front' : 'rear'}_${s < 0 ? 'l' : 'r'}`;
      const bindQ = sp.worldQ.clone().invert();
      const limb = b.joint(legId, sp.id, [s * (sp.w / 2 - 4), -2, -sp.len / 2], bindQ);
      legBinds.push({ id: legId, bindQ, fore, s });
      const elbow = [s * 13, -12, fore ? 10 : -10];
      const heel = [s * 15, -28, fore ? 22 : 6];
      b.beam(limb, 'arm', crimson, [0, 0, 0], elbow, 12.5, 12.5, 'base', 0.62, true);
      b.beam(limb, 'fore', gold, elbow, heel, 10.5, 10.5, 'base', 0.62, true);
      b.box(limb, 'cuff', gold, [s * 15, heel[1] + 2, heel[2] + 3], [14.5, 5.5, 11], turn(), 'detail');
      b.box(limb, 'paw', rawGold, [s * 15, heel[1] - 1, heel[2] + 6], [14, 7.5, 14], turn(), 'base', true);
      for (const t of [-1, 0, 1]) {
        b.beam(limb, `claw_${t + 1}`, ivory,
          [s * 15 + t * 4.5, heel[1] - 2, heel[2] + 11],
          [s * 15 + t * 7.2, heel[1] - 9, heel[2] + (t === 0 ? 22 : 19)],
          3.8, 4.0, t === 0 ? 'base' : 'detail');
      }
    }
  }

  function animate(name, dur, amp) {
    const roar = name === 'roar';
    const tracks = [];
    const lift = (t) => (1 - Math.cos(t)) * 0.5;
    const wave = (t, i) => Math.sin(t - i * 0.48) + Math.sin(i * 0.48);
    const orient = (t, i) => (i < 0 ? turn() : spine[i].worldQ.clone().multiply(turn(amp * 0.7 * wave(t, i), amp * 0.65 * wave(t, i + 2))));

    makeTrack(tracks, root, dur, (t) => [0, roar ? 14 * lift(t) : 6 * Math.sin(t), 0], 'TRANSLATION');
    makeTrack(tracks, head, dur, (t) => headBind.clone().multiply(turn(roar ? -16 * lift(t) : amp * 0.6 * Math.sin(t), 7 * Math.sin(t))));
    makeTrack(tracks, jaw, dur, (t) => turn(20 + (roar ? 32 * lift(t) ** 2 : 5 * Math.sin(t))));
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'l' : 'r';
      makeTrack(tracks, `whisker_${side}`, dur, (t) => turn(4 * Math.sin(t * 2), s * 7 * Math.sin(t), s * 8 * Math.sin(t)));
    }
    finBinds.forEach(({ id, bindQ, s }) => {
      makeTrack(tracks, id, dur, (t) => bindQ.clone().multiply(turn(roar ? -12 * lift(t) : 4 * Math.cos(t), s * (roar ? -14 * lift(t) : 8 * Math.sin(t)), s * (roar ? 20 * lift(t) : 12 * Math.sin(t)))));
    });
    spine.forEach(({ id }, i) => makeTrack(tracks, id, dur, (t) => orient(t, i - 1).invert().multiply(orient(t, i))));
    legBinds.forEach(({ id, bindQ, fore, s }) => {
      const ph = (fore ? 0 : Math.PI) + (s < 0 ? 0 : 0.7);
      makeTrack(tracks, id, dur, (t) => bindQ.clone().multiply(turn(roar && fore ? -28 * lift(t) : 10 * Math.sin(t + ph), 0, s * 5 * Math.sin(t + ph))));
    });
    makeTrack(tracks, tailFan, dur, (t) => turn(20 + 14 * Math.sin(t - 2.6), 20 * Math.sin(t - 2.2)));
    return { schemaVersion: 1, id: `is7mc:solar_emperor_dragon_${name}`, durationSeconds: dur, loop: !roar, tracks, events: [] };
  }

  b.exportModel('solar_emperor_dragon', [animate('idle', 3.4, 3.0), animate('glide', 2.0, 5.5), animate('roar', 1.8, 4.2)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// 3. BĂNG TINH CỰ LONG — is7mc:astral_frost_dragon
// Wide-winged Crystalline Celestial Frost Wyrm with sweeping 2-joint wings,
// glowing sea_lantern veins & chest crystal core, and spiked ice tail mace.
// ══════════════════════════════════════════════════════════════════════════════
function buildAstralFrostDragon() {
  const b = makeBuilder('is7mc:astral_frost_dragon', 'Astral Frost Dragon');
  const blueIce = 'blue_ice', packedIce = 'packed_ice', diamond = 'diamond_block';
  const darkPris = 'dark_prismarine', pris = 'prismarine_bricks', glow = 'sea_lantern', ivory = 'quartz_block';

  const root = b.joint('root', undefined, [0, 0, 0]);
  const stations = [
    [0, 128, 76, 30], [0, 108, 48, 32], [0, 92, 20, 34], [0, 82, -10, 32],
    [0, 74, -40, 29], [0, 68, -68, 25], [0, 66, -96, 21], [0, 70, -120, 17],
    [0, 78, -142, 13],
  ];
  const spine = [];
  let parent = root, pivot = [stations[0][0], stations[0][1], stations[0][2]], lastQ = turn();
  for (let i = 0; i < stations.length - 1; i++) {
    const [x0, y0, z0, w0] = stations[i], [x1, y1, z1, w1] = stations[i + 1];
    const w = (w0 + w1) * 0.5;
    const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const worldQ = b.segQ(x1 - x0, y1 - y0, z1 - z0);
    const id = b.joint('spine_' + i, parent, pivot, lastQ.clone().invert().multiply(worldQ));
    spine.push({ id, worldQ, len, w });
    const d = w / 30;
    const zf = (i % 2 === 0 ? 0.5 : -0.5) * d;
    b.box(id, 'scale', i % 2 === 0 ? blueIce : darkPris, [0, 3.5 * d, -len / 2], [w + zf, 21 * d + zf * 0.6, len + 18 * d], turn(), 'base', true);
    b.box(id, 'belly', i === 1 || i === 2 ? glow : packedIce, [0, -8.5 * d - zf * 0.5, -len / 2], [w * 0.8 + zf * 0.5, 11 * d, len + 18 * d], turn(), 'base', true);
    b.beam(id, 'crest', i % 2 === 0 ? diamond : ivory, [0, 12 * d, -len * 0.3], [0, 30 * d, -len * 0.8], 5.6 * d, 5.2 * d, i % 2 === 0 ? 'base' : 'detail');
    pivot = [0, 0, -len];
    parent = id;
    lastQ = worldQ;
  }
  // Chest frost heart core
  b.box(spine[1].id, 'heart_core', glow, [0, -14, -spine[1].len * 0.5], [16, 12, 16], turn(0, 45, 0), 'detail');

  // Whip tail + crystalline mace flail
  const tailWhip = b.joint('tail_whip', parent, pivot, turn(10));
  b.box(tailWhip, 'seg', packedIce, [0, 0, -12], [11, 10, 26], turn(), 'base', true);
  const tailMace = b.joint('tail_mace', tailWhip, [0, 0, -22], turn(14));
  b.beam(tailMace, 'spear', diamond, [0, 0, 4], [0, 6, -38], 10, 9, 'base', 0.62, true);
  b.beam(tailMace, 'spike_l', ivory, [0, 0, -4], [-18, 8, -28], 6, 5.5, 'base', 0.62, true);
  b.beam(tailMace, 'spike_r', ivory, [0, 0, -4], [18, 8, -28], 6, 5.5, 'base', 0.62, true);
  b.box(tailMace, 'core', glow, [0, 5, -24], [11, 11, 11], turn(45, 45, 0), 'detail');

  // Broad 2-joint crystalline frost wings with full overlapping membranes!
  const wBinds = {};
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    const wIn = b.joint(`wing_${side}_in`, spine[1].id, [s * 14, 10, -spine[1].len * 0.4],
      spine[1].worldQ.clone().invert().multiply(turn(0, -s * 10, s * 16)));
    wBinds[wIn] = turn(0, -s * 10, s * 16);
    b.box(wIn, 'pauldron', diamond, [s * 6, 3, 0], [14, 10, 16], turn(), 'detail');
    b.beam(wIn, 'spar_a', ivory, [0, 0, 4], [s * 34, 16, -2], 9.0, 8.0, 'base', 0.62, true);
    b.beam(wIn, 'spar_b', diamond, [s * 32, 15, -2], [s * 64, 22, -10], 8.0, 7.2, 'base', 0.62, true);
    b.beam(wIn, 'lead_spike', diamond, [s * 42, 18, -2], [s * 50, 32, 10], 4.8, 4.8, 'detail', 0.85);
    b.beam(wIn, 'rib_0', glow, [s * 18, 8, -1], [s * 14, -4, -38], 4.2, 3.8, 'detail');
    b.beam(wIn, 'rib_1', glow, [s * 40, 16, -4], [s * 38, 0, -44], 4.2, 3.8, 'detail');
    b.box(wIn, 'mem_0', pris, [s * 22, 4.5, -18], [38, 4.2, 36], turn(4, s * 10, 18 * s), 'base', true);
    b.box(wIn, 'mem_1', blueIce, [s * 46, 10.5, -22], [38, 4.2, 36], turn(3, s * 6, 14 * s), 'base', true);

    const wOut = b.joint(`wing_${side}_out`, wIn, [s * 62, 21, -10], turn(0, -s * 6, -s * 22));
    wBinds[wOut] = turn(0, -s * 6, -s * 22);
    b.beam(wOut, 'spar_c', diamond, [0, 0, 2], [s * 38, 4, -6], 7.0, 6.0, 'base', 0.62, true);
    b.beam(wOut, 'spar_d', ivory, [s * 36, 3, -6], [s * 76, -6, -18], 5.6, 5.0, 'base', 0.62, true);
    b.beam(wOut, 'tip_spur', glow, [s * 68, -4, -15], [s * 90, -10, -24], 4.6, 4.4, 'detail', 0.9);
    b.beam(wOut, 'claw', ivory, [0, 0, 3], [s * 8, 16, 12], 5.0, 5.0, 'detail');
    b.beam(wOut, 'f_0', glow, [s * 8, 2, -2], [s * 4, -8, -42], 3.8, 3.5, 'detail');
    b.beam(wOut, 'f_1', diamond, [s * 26, 2.5, -5], [s * 28, -8, -46], 3.8, 3.5, 'detail');
    b.beam(wOut, 'f_2', glow, [s * 48, 0.5, -10], [s * 58, -8, -44], 3.6, 3.4, 'detail');
    b.box(wOut, 'mem_a', packedIce, [s * 16, -0.5, -20], [38, 3.6, 36], turn(2, s * 8, -4 * s), 'base', true);
    b.box(wOut, 'mem_b', blueIce, [s * 42, -2.0, -22], [38, 3.6, 34], turn(1, s * 4, -6 * s), 'base', true);
    b.box(wOut, 'mem_c', darkPris, [s * 64, -5.0, -22], [30, 3.4, 28], turn(0, s * 2, -8 * s), 'detail');
  }

  // Glacial Helm Dragon Head
  const head = b.joint('head', spine[0].id, [0, 2, 4], spine[0].worldQ.clone().invert().multiply(turn(8, 0, 0)));
  const headBind = spine[0].worldQ.clone().invert().multiply(turn(8, 0, 0));
  b.box(head, 'neck_bridge', darkPris, [0, -2, -6], [34, 28, 26], turn(), 'base', true);
  b.box(head, 'skull', blueIce, [0, 2, 10], [39, 30, 36], turn(), 'base', true);
  b.box(head, 'snout', packedIce, [0, -2, 34], [25, 14, 28], turn(), 'base', true);
  b.box(head, 'nose', diamond, [0, -2, 48], [26, 11, 10]);
  b.box(head, 'crest', diamond, [0, 20, 10], [11, 16, 18], turn(-14), 'base', true);

  const jaw = b.joint('jaw', head, [0, -10, 8], turn(18));
  b.box(jaw, 'hinge', darkPris, [0, -2, 6], [23, 9, 14], turn(), 'base', true);
  b.box(jaw, 'mandible', packedIce, [0, -4, 24], [19, 7, 34], turn(), 'base', true);
  b.box(jaw, 'chin_spike', ivory, [0, -9, 32], [7, 11, 10], turn(20), 'detail');

  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    b.box(head, `${side}_socket`, darkPris, [s * 14, 5, 22], [11, 11, 11]);
    b.box(head, `${side}_eye`, glow, [s * 15.8, 5.2, 23.8], [8, 7.8, 9]);
    b.box(head, `${side}_brow`, ivory, [s * 12, 12.5, 26], [24, 5.5, 8], turn(0, -s * 12, s * 20));
    b.beam(head, `${side}_crown`, diamond, [s * 8, 14, 18], [s * 15, 29, 4], 4.8, 4.8, 'detail', 0.85);
    b.beam(head, `${side}_horn0`, ivory, [s * 11, 15, 8], [s * 20, 34, -12], 7.0, 7.0, 'base', 0.62, true);
    b.beam(head, `${side}_horn1`, diamond, [s * 19, 32, -11], [s * 28, 50, -38], 5.6, 5.6, 'base', 0.62, true);
    b.beam(head, `${side}_cheek`, diamond, [s * 18, 0, 8], [s * 26, -4, -16], 5.0, 5.0, 'detail');
    b.box(jaw, `${side}_fang`, ivory, [s * 6.8, 2.5, 36], [3.2, 6.5, 3.2], turn(), 'detail');
  }

  // 4 clawed frost limbs
  const legBinds = [];
  for (const [idx, fore] of [[2, true], [5, false]]) {
    const sp = spine[idx];
    for (const s of [-1, 1]) {
      const legId = `${fore ? 'front' : 'rear'}_${s < 0 ? 'l' : 'r'}`;
      const bindQ = sp.worldQ.clone().invert();
      const limb = b.joint(legId, sp.id, [s * (sp.w / 2 - 4), -2, -sp.len / 2], bindQ);
      legBinds.push({ id: legId, bindQ, fore, s });
      const elbow = [s * 13, -14, -8], heel = [s * 15, -34, fore ? 8 : 2];
      b.beam(limb, 'arm', darkPris, [0, 0, 0], elbow, 12, 12, 'base', 0.62, true);
      b.beam(limb, 'fore', blueIce, elbow, heel, 10, 10, 'base', 0.62, true);
      b.box(limb, 'cuff', diamond, [s * 15, heel[1] + 2, heel[2] + 3], [14, 5.2, 11], turn(), 'detail');
      b.box(limb, 'paw', packedIce, [s * 15, heel[1] - 1, heel[2] + 5], [13.5, 7, 13.5], turn(), 'base', true);
      for (const t of [-1, 0, 1]) {
        b.beam(limb, `claw_${t + 1}`, ivory,
          [s * 15 + t * 4.4, heel[1] - 2, heel[2] + 10],
          [s * 15 + t * 7.0, heel[1] - 9, heel[2] + (t === 0 ? 21 : 18)],
          3.6, 3.8, t === 0 ? 'base' : 'detail');
      }
    }
  }

  function animate(name, dur, amp) {
    const roar = name === 'roar';
    const tracks = [];
    const lift = (t) => (1 - Math.cos(t)) * 0.5;
    const wave = (t, i) => Math.sin(t - i * 0.6) + Math.sin(i * 0.6);
    const orient = (t, i) => (i < 0 ? turn() : spine[i].worldQ.clone().multiply(turn(amp * 0.72 * wave(t, i), amp * 0.55 * wave(t, i + 2))));

    makeTrack(tracks, root, dur, (t) => [0, roar ? 16 * lift(t) : 7 * Math.sin(t), 0], 'TRANSLATION');
    makeTrack(tracks, head, dur, (t) => headBind.clone().multiply(turn(roar ? -20 * lift(t) : amp * 0.7 * Math.sin(t), 6 * Math.sin(t))));
    makeTrack(tracks, jaw, dur, (t) => turn(18 + (roar ? 34 * lift(t) ** 2 : 5 * Math.sin(t))));
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'l' : 'r';
      const wIn = `wing_${side}_in`, wOut = `wing_${side}_out`;
      makeTrack(tracks, wIn, dur, (t) => spine[1].worldQ.clone().invert().multiply(wBinds[wIn]).multiply(
        turn(roar ? -10 * lift(t) : 5 * Math.cos(t) - 5, s * (roar ? -12 * lift(t) : 7 * Math.sin(t - 0.3)), s * (roar ? 30 * lift(t) : 21 * Math.sin(t)))));
      makeTrack(tracks, wOut, dur, (t) => wBinds[wOut].clone().multiply(
        turn(roar ? -6 * lift(t) : 4 * Math.sin(t - 0.8), s * 6 * Math.sin(t - 0.7), s * (roar ? 24 * lift(t) : 19 * Math.sin(t - 0.75)))));
    }
    spine.forEach(({ id }, i) => makeTrack(tracks, id, dur, (t) => orient(t, i - 1).invert().multiply(orient(t, i))));
    legBinds.forEach(({ id, bindQ, fore, s }) => {
      const ph = (fore ? 0 : Math.PI) + (s < 0 ? 0 : 0.7);
      makeTrack(tracks, id, dur, (t) => bindQ.clone().multiply(turn(roar && fore ? -32 * lift(t) : 12 * Math.sin(t + ph), 0, s * 5 * Math.sin(t + ph))));
    });
    makeTrack(tracks, tailWhip, dur, (t) => turn(10 + 10 * Math.sin(t - 2.4), 16 * Math.sin(t - 2.0)));
    makeTrack(tracks, tailMace, dur, (t) => turn(14 + 14 * Math.sin(t - 3.0), 22 * Math.sin(t - 2.6)));
    return { schemaVersion: 1, id: `is7mc:astral_frost_dragon_${name}`, durationSeconds: dur, loop: !roar, tracks, events: [] };
  }

  b.exportModel('astral_frost_dragon', [animate('idle', 3.2, 3.8), animate('glide', 1.9, 6.8), animate('roar', 1.7, 5.0)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// 4. BẠCH HỔ THÁNH TÔN — is7mc:celestial_white_tiger
// Armored Sacred White Tiger inspired by the screenshot guardian, sculpted
// larger & richer with gold shoulder pauldrons, orange-black royal markings,
// twin sweeping golden-cyan wind ribbons, glowing eyes & articulated striped tail.
// ══════════════════════════════════════════════════════════════════════════════
function buildCelestialWhiteTiger() {
  const b = makeBuilder('is7mc:celestial_white_tiger', 'Celestial White Tiger');
  const white = 'calcite', fur = 'quartz_block', smooth = 'smooth_quartz';
  const orange = 'orange_concrete', black = 'black_concrete';
  const gold = 'gold_block', rawGold = 'raw_gold_block', glow = 'sea_lantern', ivory = 'bone_block';

  const root = b.joint('root', undefined, [0, 0, 0]);
  const pelvis = b.joint('pelvis', root, [0, 66, -34]);
  b.box(pelvis, 'hip', white, [0, 4, -4], [40, 34, 42], turn(), 'base', true);
  b.box(pelvis, 'stripe_l', black, [-20.5, 6, -6], [3, 18, 8], turn(0, 0, 8), 'detail');
  b.box(pelvis, 'stripe_r', black, [20.5, 6, -6], [3, 18, 8], turn(0, 0, -8), 'detail');
  b.box(pelvis, 'armor_rump', orange, [0, 18, -10], [34, 10, 26], turn(-8), 'base', true);

  const torso = b.joint('torso', pelvis, [0, 6, 18]);
  b.box(torso, 'mid', fur, [0, 2, 18], [40, 34, 54], turn(), 'base', true);
  b.box(torso, 'saddle', orange, [0, 17, 18], [38, 9.5, 36], turn(), 'base', true);
  b.box(torso, 'belt', gold, [0, 0, 14], [43, 25, 10], turn(), 'detail');
  b.box(torso, 't_stripe_l', black, [-20.2, 4, 2], [3.4, 20, 7], turn(0, 0, 6), 'detail');
  b.box(torso, 't_stripe_r', black, [20.2, 4, 2], [3.4, 20, 7], turn(0, 0, -6), 'detail');
  b.box(torso, 't_stripe_l2', black, [-20.2, 4, 26], [3.4, 18, 7], turn(0, 0, -6), 'detail');
  b.box(torso, 't_stripe_r2', black, [20.2, 4, 26], [3.4, 18, 7], turn(0, 0, 6), 'detail');

  const chest = b.joint('chest', torso, [0, 4, 34]);
  b.box(chest, 'ribcage', white, [0, 4, 18], [50, 44, 48], turn(), 'base', true);
  b.box(chest, 'mane_front', smooth, [0, -2, 36], [42, 38, 16], turn(), 'base', true);
  b.box(chest, 'mane_back_l', smooth, [-20, 16, 26], [16, 28, 22], turn(-10, -14, 18), 'detail');
  b.box(chest, 'mane_back_r', smooth, [20, 16, 26], [16, 28, 22], turn(-10, 14, -18), 'detail');
  b.box(chest, 'chest_plate', gold, [0, -4, 43], [26, 22, 9], turn(), 'base', true);
  b.box(chest, 'chest_gem', glow, [0, -2, 46.5], [10, 10, 6], turn(0, 0, 45), 'detail');

  const neck = b.joint('neck', chest, [0, 16, 30], turn(-18));
  b.box(neck, 'base', fur, [0, 12, 8], [34, 30, 30], turn(), 'base', true);
  b.box(neck, 'ruff', orange, [0, 18, -4], [42, 22, 18], turn(-14), 'base', true);
  b.box(neck, 'mane_l', smooth, [-18, 10, 4], [14, 26, 20], turn(-12, -16, 16), 'detail');
  b.box(neck, 'mane_r', smooth, [18, 10, 4], [14, 26, 20], turn(-12, 16, -16), 'detail');
  b.box(neck, 'mane_top', gold, [0, 26, -2], [20, 10, 16], turn(-16), 'detail');

  const head = b.joint('head', neck, [0, 22, 18], turn(20));
  b.box(head, 'skull', white, [0, 6, 10], [38, 32, 32], turn(), 'base', true);
  b.box(head, 'snout', fur, [0, -2, 28], [22, 15, 18], turn(), 'base', true);
  b.box(head, 'nose', black, [0, 1, 36.5], [10, 7, 5]);
  b.box(head, 'crown', gold, [0, 23, 14], [14, 10, 12], turn(-8), 'base', true);
  b.box(head, 'crown_l', gold, [-9, 22, 12], [6, 9, 8], turn(-10, 0, 20), 'detail');
  b.box(head, 'crown_r', gold, [9, 22, 12], [6, 9, 8], turn(-10, 0, -20), 'detail');
  b.box(head, 'crown_gem', glow, [0, 21, 19.5], [7, 7, 5], turn(0, 0, 45), 'detail');
  // Sculpted regal "王" forehead bars overlapping skull
  b.box(head, 'wang_top', black, [0, 17.5, 25.0], [15, 2.8, 3.6], turn(), 'detail');
  b.box(head, 'wang_mid', gold, [0, 14.0, 25.2], [11, 2.6, 3.6], turn(), 'detail');
  b.box(head, 'wang_bot', black, [0, 10.5, 25.0], [15, 2.8, 3.6], turn(), 'detail');
  b.box(head, 'wang_v', black, [0, 14.0, 24.9], [3.2, 9.8, 3.4], turn(), 'detail');

  const jaw = b.joint('jaw', head, [0, -6, 12], turn(14));
  b.box(jaw, 'hinge', white, [0, 0, 2], [22, 11, 14], turn(), 'base', true);
  b.box(jaw, 'mandible', smooth, [0, -4, 14], [18, 8, 22], turn(), 'base', true);
  b.box(jaw, 'chin', fur, [0, -6, 20], [12, 6, 10], turn(), 'detail');

  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    b.box(head, `${side}_ear`, white, [s * 16, 24, 2], [11, 13, 8], turn(-8, 0, -s * 16), 'base', true);
    b.box(head, `${side}_ear_in`, orange, [s * 16, 24, 5], [7, 9, 4], turn(-8, 0, -s * 16), 'detail');
    b.box(head, `${side}_eye`, glow, [s * 12, 9, 25], [8.5, 6.5, 6]);
    b.box(head, `${side}_brow`, black, [s * 12, 13.5, 25.5], [12, 3.5, 5], turn(0, 0, s * 14), 'detail');
    b.box(head, `${side}_cheek`, fur, [s * 20, -1, 10], [10, 16, 20], turn(0, -s * 12, 0));
    b.beam(head, `cheek_tuft_${side}`, smooth, [s * 20, -2, 8], [s * 30, -8, -4], 6.4, 9.0, 'detail', 0.85);
    b.box(head, `${side}_cstripe`, black, [s * 23, -2, 12], [5, 5, 16], turn(0, -s * 12, 0), 'detail');
    b.box(jaw, `${side}_fang`, ivory, [s * 6, 3, 21], [3, 6.5, 3], turn(), 'detail');
    b.box(head, `${side}_ufang`, ivory, [s * 7.2, -7.5, 31], [3, 6.2, 3], turn(), 'detail');

    // Ornate golden shoulder pauldrons
    b.box(chest, `${side}_pauldron`, gold, [s * 26, 14, 18], [13, 18, 26], turn(0, 0, -s * 18), 'base', true);
    b.box(chest, `${side}_ptrim`, orange, [s * 29, 10, 18], [9, 10, 22], turn(0, 0, -s * 18), 'detail');

    // Twin sweeping 6-segment golden-cyan celestial silk ribbons arching smoothly behind the tiger!
    const ribbon = b.joint(`ribbon_${side}`, chest, [s * 22, 22, 12], turn(14, -s * 16, s * 18));
    b.beam(ribbon, 'seg0', gold, [0, 0, 0], [s * 14, 18, -16], 8.6, 5.8, 'base', 1.2, true);
    b.beam(ribbon, 'seg1', glow, [s * 13, 17, -15], [s * 26, 32, -38], 8.0, 5.2, 'base', 1.2, true);
    b.beam(ribbon, 'seg2', orange, [s * 25, 31, -36], [s * 34, 36, -64], 7.4, 4.8, 'detail', 1.2);
    b.beam(ribbon, 'seg3', glow, [s * 33, 35, -62], [s * 32, 26, -90], 6.8, 4.4, 'detail', 1.2);
    b.beam(ribbon, 'seg4', rawGold, [s * 31, 25, -88], [s * 22, 14, -112], 6.0, 4.0, 'detail', 1.2);
    b.beam(ribbon, 'seg5', orange, [s * 22, 14, -110], [s * 14, 8, -130], 5.2, 3.6, 'detail', 1.2);
    b.box(ribbon, 'ribbon_tip', glow, [s * 13, 7, -132], [8.5, 4.2, 11], turn(0, -s * 12, s * 16), 'detail');
  }

  // 4 Muscular prowling tiger legs with gold ankle cuffs, knee guards & ivory claws
  const legs = [];
  for (const [isFront, pBone, lx, ly, lz] of [
    [true, chest, -20, -10, 18], [true, chest, 20, -10, 18],
    [false, pelvis, -18, -6, -8], [false, pelvis, 18, -6, -8],
  ]) {
    const id = `${isFront ? 'front' : 'rear'}_${lx < 0 ? 'l' : 'r'}`;
    const leg = b.joint(id, pBone, [lx, ly, lz]);
    legs.push({ id, isFront, s: lx < 0 ? -1 : 1 });
    b.box(leg, 'upper', isFront ? fur : white, [0, -18, 0], [18, 36, 20], turn(), 'base', true);
    b.box(leg, 'stripe', black, [lx < 0 ? -8 : 8, -16, 2], [5, 6, 18], turn(), 'detail');
    b.box(leg, 'knee_pad', gold, [0, -28, 10], [14, 10, 7], turn(-8), 'detail');
    b.box(leg, 'lower', smooth, [0, -40, 4], [14, 24, 15], turn(), 'base', true);
    b.box(leg, 'cuff', gold, [0, -46, 4], [16, 6, 17], turn(), 'detail');
    b.box(leg, 'paw', white, [0, -54, 10], [17, 10, 22], turn(), 'base', true);
    for (const t of [-1, 0, 1]) {
      b.beam(leg, `claw_${t + 1}`, ivory, [t * 5.2, -55, 19], [t * 6.0, -58, 28], 3.2, 3.4, t === 0 ? 'base' : 'detail');
    }
  }

  // 4-bone articulated sweeping striped tail!
  const tailBones = [];
  let tp = pelvis, tpiv = [0, 8, -22];
  for (let i = 0; i < 4; i++) {
    const tid = b.joint(`tail_${i}`, tp, tpiv, turn(i === 0 ? 18 : i === 1 ? -14 : 16));
    tailBones.push({ id: tid, baseRot: i === 0 ? 18 : i === 1 ? -14 : 16 });
    const w = 13 - i * 1.8;
    b.box(tid, 'seg', i % 2 === 0 ? white : black, [0, 0, -14], [w, w, 32], turn(), 'base', true);
    if (i === 3) {
      b.box(tid, 'tip', gold, [0, 0, -28], [10, 10, 14], turn(), 'detail');
      b.beam(tid, 'tip_l', glow, [-2, 0, -24], [-10, 4, -38], 4.2, 4.2, 'detail', 0.9);
      b.beam(tid, 'tip_r', glow, [2, 0, -24], [10, 4, -38], 4.2, 4.2, 'detail', 0.9);
    }
    tp = tid;
    tpiv = [0, 0, -24];
  }

  function animate(name, dur) {
    const roar = name === 'roar';
    const glide = name === 'glide';
    const tracks = [];
    const lift = (t) => (1 - Math.cos(t)) * 0.5;

    makeTrack(tracks, root, dur, (t) => [0, roar ? 10 * lift(t) : glide ? 7 * Math.abs(Math.sin(t)) : 3.5 * Math.sin(t), 0], 'TRANSLATION');
    makeTrack(tracks, pelvis, dur, (t) => turn(roar ? -16 * lift(t) : glide ? 6 * Math.sin(t) : 2 * Math.sin(t)));
    makeTrack(tracks, torso, dur, (t) => turn(glide ? -5 * Math.sin(t) : 2 * Math.sin(t), 3 * Math.sin(t)));
    makeTrack(tracks, chest, dur, (t) => turn(roar ? -14 * lift(t) : 2 * Math.cos(t)));
    makeTrack(tracks, neck, dur, (t) => turn(-18 + (roar ? -18 * lift(t) : 4 * Math.sin(t))));
    makeTrack(tracks, head, dur, (t) => turn(20 + (roar ? -12 * lift(t) : 4 * Math.sin(t)), 5 * Math.sin(t)));
    makeTrack(tracks, jaw, dur, (t) => turn(14 + (roar ? 34 * lift(t) ** 2 : 4 * Math.sin(t))));
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'l' : 'r';
      makeTrack(tracks, `ribbon_${side}`, dur, (t) => turn(14 + (roar ? -12 * lift(t) : 7 * Math.sin(t)), -s * (16 + 8 * Math.sin(t)), s * (18 + 10 * Math.cos(t))));
    }
    legs.forEach(({ id, isFront, s }) => {
      const ph = (isFront ? 0 : Math.PI) + (s < 0 ? 0 : Math.PI * 0.35);
      makeTrack(tracks, id, dur, (t) => turn(roar && isFront ? -38 * lift(t) : glide ? 26 * Math.sin(t + ph) : 3 * Math.sin(t + ph)));
    });
    tailBones.forEach(({ id, baseRot }, i) => {
      makeTrack(tracks, id, dur, (t) => turn(baseRot + 8 * Math.sin(t - i * 0.5), 14 * Math.sin(t - i * 0.6)));
    });
    return { schemaVersion: 1, id: `is7mc:celestial_white_tiger_${name}`, durationSeconds: dur, loop: !roar, tracks, events: [] };
  }

  b.exportModel('celestial_white_tiger', [animate('idle', 3.0), animate('glide', 1.4), animate('roar', 1.6)]);
}

buildVoidHaloDragon();
buildSolarEmperorDragon();
buildAstralFrostDragon();
buildCelestialWhiteTiger();
