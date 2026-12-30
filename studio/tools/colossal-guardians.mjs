// 4 Original Colossal Guardian .ldpet Models (Wave 2) for Skyblock, SkyFree & BoxMine (IS7MC):
//   1. is7mc:emerald_sky_sovereign     (Thanh Long Thiên Đế)    — towering double-arch jade cloud-serpent dragon
//   2. is7mc:abyssal_thunder_leviathan (Lôi Đình Hải Long)       — forward-crested storm sea dragon with trident tail
//   3. is7mc:crimson_inferno_phoenix   (Huyết Viêm Thần Phượng)  — wide-winged flame phoenix with 3 flowing streamers
//   4. is7mc:obsidian_dread_behemoth   (Huyền Vũ Cự Thú)         — obsidian fortress tortoise + coiled spirit serpent
// All coordinates in hundredths of a block. +Z forward, +Y up.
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
// 1. THANH LONG THIÊN ĐẾ — is7mc:emerald_sky_sovereign
// Towering double-arch Celestial Jade Cloud-Serpent Dragon with radial emerald-gold
// dorsal spikes, golden cloud-scroll shoulder wisps & cradled Jade Dragon Pearl.
// ══════════════════════════════════════════════════════════════════════════════
function buildEmeraldSkySovereign() {
  const b = makeBuilder('is7mc:emerald_sky_sovereign', 'Emerald Sky Sovereign');
  const jade = 'emerald_block', mint = 'oxidized_copper', pris = 'prismarine_bricks';
  const belly = 'smooth_sandstone', gold = 'gold_block', rawGold = 'raw_gold_block';
  const glow = 'verdant_froglight', ivory = 'bone_block';

  const root = b.joint('root', undefined, [0, 0, 0]);
  const controlPts = [
    new Vector3(0, 204, 30),
    new Vector3(-40, 186, 12),
    new Vector3(-78, 146, -12),
    new Vector3(-84, 92, -26),
    new Vector3(-46, 46, -24),
    new Vector3(8, 28, -10),
    new Vector3(62, 42, -16),
    new Vector3(86, 86, -28),
    new Vector3(72, 138, -22),
    new Vector3(36, 174, -8),
    new Vector3(6, 198, -26),
  ];
  const curve = new CatmullRomCurve3(controlPts, false, 'centripetal', 0.5);
  const SEGS = 14;
  const pts = curve.getSpacedPoints(SEGS);
  const widthAt = (u) => (u < 0.45 ? 32 - u * 4 : 30.2 - Math.pow((u - 0.45) / 0.55, 1.32) * 16.5);
  const haloCenter = new Vector3(0, 114, -18);

  const spine = [];
  let parent = root, pivot = [pts[0].x, pts[0].y, pts[0].z], lastQ = turn();
  for (let i = 0; i < SEGS; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const w = (widthAt(i / SEGS) + widthAt((i + 1) / SEGS)) * 0.5 + 2;
    const len = p0.distanceTo(p1);
    const worldQ = b.segQ(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
    const id = b.joint('spine_' + i, parent, pivot, lastQ.clone().invert().multiply(worldQ));
    spine.push({ id, worldQ, len, w });
    const d = w / 30;
    const zf = (i % 2 === 0 ? 0.5 : -0.5) * d;
    const scaleMat = i % 3 === 0 ? jade : (i % 2 === 0 ? pris : mint);
    b.box(id, 'scale', scaleMat, [0, 3 * d, -len / 2], [w + zf, 21 * d + zf * 0.6, len + 20 * d], turn(), 'base', true);
    b.box(id, 'belly', belly, [0, -8.5 * d - zf * 0.5, -len / 2], [w * 0.8 + zf * 0.5, 11.5 * d, len + 20 * d], turn(), 'base', true);
    if (i < 13) {
      const midWorld = p0.clone().lerp(p1, 0.5);
      const outWorld = midWorld.clone().sub(haloCenter);
      outWorld.z *= 0.28;
      outWorld.normalize();
      const outLocal = outWorld.clone().applyQuaternion(worldQ.clone().invert());
      const a = outLocal.clone().multiplyScalar(8 * d);
      const tip = outLocal.clone().multiplyScalar(31 * d).add(new Vector3(0, 0, -len * 0.35));
      b.beam(id, 'crest', i % 2 === 0 ? gold : glow,
        [a.x, a.y, -len * 0.4 + a.z], [tip.x, tip.y, -len * 0.45 + tip.z],
        6.6 * d, 6.0 * d, i % 2 === 0 ? 'base' : 'detail');
    }
    if (i === 1 || i === 4 || i === 7 || i === 10 || i === 12) {
      b.box(id, 'ring', gold, [0, 0, -len / 2], [w + 5.5, 26 * d, 7.2], turn(), 'detail');
      b.box(id, 'ring_gem', glow, [0, 12.2 * d, -len / 2], [6.4 * d, 6.4 * d, 6.4 * d], turn(0, 0, 45), 'detail');
    }
    pivot = [0, 0, -len];
    parent = id;
    lastQ = worldQ;
  }

  // Emerald-Gold Fanned Tail Plume
  const tailFan = b.joint('tail_fan', parent, pivot, turn(16, 0, 0));
  b.beam(tailFan, 'core', gold, [0, 0, 6], [0, 18, -42], 11, 8, 'base', 0.62, true);
  b.beam(tailFan, 'plume_l', jade, [0, 2, 2], [-22, 20, -34], 7, 5.8, 'base', 0.62, true);
  b.beam(tailFan, 'plume_r', jade, [0, 2, 2], [22, 20, -34], 7, 5.8, 'base', 0.62, true);
  b.beam(tailFan, 'barb_l', gold, [-6, 4, -4], [-28, 12, -22], 5.0, 4.4, 'detail', 0.85);
  b.beam(tailFan, 'barb_r', gold, [6, 4, -4], [28, 12, -22], 5.0, 4.4, 'detail', 0.85);
  b.box(tailFan, 'orb', glow, [0, 15, -36], [12, 12, 12], turn(0, 0, 45), 'detail');

  // Sweeping Golden Cloud-Scroll Shoulder Wisps
  const wispBinds = [];
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    const sp = spine[2];
    const bindQ = sp.worldQ.clone().invert().multiply(turn(10, -s * 14, s * 16));
    const wisp = b.joint(`wisp_${side}`, sp.id, [s * (sp.w / 2 - 2), 6, -sp.len / 2], bindQ);
    wispBinds.push({ id: `wisp_${side}`, bindQ, s });
    b.box(wisp, 'shoulder', gold, [s * 6, 2, 0], [14, 12, 16], turn(), 'base', true);
    b.beam(wisp, 'curl_a', jade, [s * 6, 4, 2], [s * 34, 22, -16], 8.0, 6.2, 'base', 0.62, true);
    b.beam(wisp, 'curl_b', glow, [s * 32, 21, -15], [s * 48, 30, -40], 6.4, 5.2, 'base', 0.62, true);
    b.beam(wisp, 'curl_c', gold, [s * 46, 29, -38], [s * 38, 14, -56], 5.6, 4.6, 'detail');
    b.beam(wisp, 'curl_d', glow, [s * 39, 15, -54], [s * 24, 18, -42], 5.0, 4.2, 'detail', 0.9);
  }

  // Royal Jade Dragon Head + Cradled Jade Dragon Pearl
  const head = b.joint('head', spine[0].id, [0, 4, 4], spine[0].worldQ.clone().invert().multiply(turn(10, 0, 0)));
  const headBind = spine[0].worldQ.clone().invert().multiply(turn(10, 0, 0));
  b.box(head, 'neck_bridge', mint, [0, -2, -6], [36, 30, 28], turn(), 'base', true);
  b.box(head, 'skull', jade, [0, 2, 10], [42, 32, 36], turn(), 'base', true);
  b.box(head, 'snout', mint, [0, -2, 34], [28, 16, 26], turn(), 'base', true);
  b.box(head, 'nose', gold, [0, -3, 47], [29, 12, 10]);
  b.box(head, 'crown', gold, [0, 21, 10], [13, 15, 16], turn(-10), 'base', true);
  b.box(head, 'crown_gem', glow, [0, 20, 20], [8, 8, 7], turn(0, 0, 45), 'detail');

  b.beam(head, 'cradle_l', gold, [-10, -12, 8], [-9, -30, 22], 3.8, 3.8, 'base', 0.62, true);
  b.beam(head, 'cradle_r', gold, [10, -12, 8], [9, -30, 22], 3.8, 3.8, 'base', 0.62, true);
  b.box(head, 'jade_pearl', glow, [0, -33, 24], [18, 18, 18], turn(20, 45, 20), 'base', true);
  b.box(head, 'pearl_ring', gold, [0, -33, 24], [22, 6, 22], turn(18, 0, -18), 'detail');

  const jaw = b.joint('jaw', head, [0, -10, 10], turn(20));
  b.box(jaw, 'hinge', mint, [0, -2, 6], [26, 10, 16], turn(), 'base', true);
  b.box(jaw, 'mandible', belly, [0, -4, 24], [22, 7.5, 34], turn(), 'base', true);
  b.box(jaw, 'beard', jade, [0, -9, 26], [10, 10, 14], turn(16), 'detail');

  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    b.box(head, `${side}_socket`, gold, [s * 15, 6, 24], [11.5, 11.5, 11]);
    b.box(head, `${side}_eye`, glow, [s * 16.8, 6.2, 25.8], [8.5, 8.2, 9.2]);
    b.box(head, `${side}_brow`, gold, [s * 13, 13.5, 28], [26, 6, 8.5], turn(0, -s * 12, s * 20));
    b.beam(head, `${side}_cheek_fin`, jade, [s * 18, -2, 8], [s * 34, -6, -15], 5.6, 11.0, 'detail', 0.8);
    b.beam(head, `${side}_horn0`, gold, [s * 12, 16, 10], [s * 19, 36, -8], 7.4, 7.4, 'base', 0.62, true);
    b.beam(head, `${side}_horn1`, ivory, [s * 18, 34, -7], [s * 28, 56, -32], 5.8, 5.8, 'base', 0.62, true);
    b.beam(head, `${side}_fork`, ivory, [s * 17, 30, -5], [s * 34, 42, 4], 4.2, 4.2, 'detail');
    b.box(jaw, `${side}_fang`, ivory, [s * 7.5, 2.5, 36], [3.5, 7, 3.5], turn(), 'detail');
    b.box(head, `${side}_ufang`, ivory, [s * 9.5, -11, 42], [3.2, 6.5, 3.2], turn(), 'detail');
    const whisker = b.joint(`whisker_${side}`, head, [s * 12, -5, 42]);
    const wc = [[0, 0, 0], [s * 12, 4, 5], [s * 25, 4, -2], [s * 37, -5, -11], [s * 48, -12, -20]];
    for (let i = 1; i < wc.length; i++) {
      b.beam(whisker, `seg_${i}`, i <= 2 || i >= 4 ? gold : glow, wc[i - 1], wc[i], 3.4, 3.4, i <= 2 ? 'base' : 'detail', 1.8);
    }
  }

  const legBinds = [];
  for (const [idx, fore] of [[3, true], [8, false]]) {
    const sp = spine[idx];
    for (const s of [-1, 1]) {
      const legId = `${fore ? 'front' : 'rear'}_${s < 0 ? 'l' : 'r'}`;
      const bindQ = sp.worldQ.clone().invert();
      const limb = b.joint(legId, sp.id, [s * (sp.w / 2 - 4), -2, -sp.len / 2], bindQ);
      legBinds.push({ id: legId, bindQ, fore, s });
      const elbow = [s * 18, -10, fore ? 12 : 4];
      const heel = [s * 24, -26, fore ? 24 : 16];
      b.beam(limb, 'arm', mint, [0, 0, 0], elbow, 12.5, 12.5, 'base', 0.62, true);
      b.beam(limb, 'fore', jade, elbow, heel, 10.5, 10.5, 'base', 0.62, true);
      b.box(limb, 'cuff', gold, [heel[0], heel[1] + 2, heel[2] + 3], [14.5, 5.5, 11], turn(), 'detail');
      b.box(limb, 'paw', pris, [heel[0], heel[1] - 1, heel[2] + 6], [14, 7.5, 14], turn(), 'base', true);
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
    const orient = (t, i) => (i < 0 ? turn() : spine[i].worldQ.clone().multiply(turn(amp * 0.7 * wave(t, i), amp * 0.65 * wave(t, i + 2))));

    makeTrack(tracks, root, dur, (t) => [0, roar ? 14 * lift(t) : 6 * Math.sin(t), 0], 'TRANSLATION');
    makeTrack(tracks, head, dur, (t) => headBind.clone().multiply(turn(roar ? -18 * lift(t) : amp * 0.6 * Math.sin(t), 6 * Math.sin(t))));
    makeTrack(tracks, jaw, dur, (t) => turn(20 + (roar ? 32 * lift(t) ** 2 : 5 * Math.sin(t))));
    for (const s of [-1, 1]) {
      makeTrack(tracks, `whisker_${s < 0 ? 'l' : 'r'}`, dur, (t) => turn(4 * Math.sin(t * 2), s * 7 * Math.sin(t), s * 8 * Math.sin(t)));
    }
    wispBinds.forEach(({ id, bindQ, s }) => {
      makeTrack(tracks, id, dur, (t) => bindQ.clone().multiply(turn(roar ? -12 * lift(t) : 5 * Math.sin(t), s * 7 * Math.cos(t), s * 10 * Math.sin(t))));
    });
    spine.forEach(({ id }, i) => makeTrack(tracks, id, dur, (t) => orient(t, i - 1).invert().multiply(orient(t, i))));
    legBinds.forEach(({ id, bindQ, fore, s }) => {
      const ph = (fore ? 0 : Math.PI) + (s < 0 ? 0 : 0.7);
      makeTrack(tracks, id, dur, (t) => bindQ.clone().multiply(turn(roar && fore ? -28 * lift(t) : 10 * Math.sin(t + ph), 0, s * 5 * Math.sin(t + ph))));
    });
    makeTrack(tracks, tailFan, dur, (t) => turn(16 + 14 * Math.sin(t - 2.6), 20 * Math.sin(t - 2.2)));
    return { schemaVersion: 1, id: `is7mc:emerald_sky_sovereign_${name}`, durationSeconds: dur, loop: !roar, tracks, events: [] };
  }

  b.exportModel('emerald_sky_sovereign', [animate('idle', 3.6, 3.0), animate('glide', 2.0, 5.4), animate('roar', 1.8, 4.2)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// 2. LÔI ĐÌNH HẢI LONG — is7mc:abyssal_thunder_leviathan
// Forward-crested Storm Sea Dragon with glowing sea_lantern lightning spikes,
// twin serrated pectoral wing-fins & forked electric trident tail.
// ══════════════════════════════════════════════════════════════════════════════
function buildAbyssalThunderLeviathan() {
  const b = makeBuilder('is7mc:abyssal_thunder_leviathan', 'Abyssal Thunder Leviathan');
  const darkPris = 'dark_prismarine', lapis = 'lapis_block', blue = 'blue_concrete';
  const pris = 'prismarine_bricks', gold = 'gold_block', glow = 'sea_lantern', ivory = 'quartz_block';

  const root = b.joint('root', undefined, [0, 0, 0]);
  const controlPts = [
    new Vector3(0, 196, 56),
    new Vector3(38, 162, 26),
    new Vector3(64, 114, -4),
    new Vector3(46, 66, -26),
    new Vector3(-6, 42, -32),
    new Vector3(-60, 56, -20),
    new Vector3(-74, 96, -18),
    new Vector3(-46, 134, -38),
    new Vector3(8, 142, -62),
    new Vector3(46, 164, -84),
  ];
  const curve = new CatmullRomCurve3(controlPts, false, 'centripetal', 0.5);
  const SEGS = 14;
  const pts = curve.getSpacedPoints(SEGS);
  const widthAt = (u) => (u < 0.4 ? 33 - u * 5 : 31.0 - Math.pow((u - 0.4) / 0.6, 1.3) * 18);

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
    b.box(id, 'scale', i % 2 === 0 ? lapis : darkPris, [0, 3 * d, -len / 2], [w + zf, 21 * d + zf * 0.6, len + 20 * d], turn(), 'base', true);
    b.box(id, 'belly', i % 3 === 1 ? glow : pris, [0, -8.5 * d - zf * 0.5, -len / 2], [w * 0.8 + zf * 0.5, 11.5 * d, len + 20 * d], turn(), 'base', true);
    if (i < 13) {
      b.beam(id, 'crest', i % 2 === 0 ? glow : gold, [0, 11 * d, -len * 0.3], [0, 31 * d, -len * 0.82], 5.6 * d, 5.2 * d, i % 2 === 0 ? 'base' : 'detail');
    }
    if (i === 2 || i === 5 || i === 8 || i === 11) {
      b.box(id, 'ring', gold, [0, 0, -len / 2], [w + 5.2, 25.5 * d, 6.8], turn(), 'detail');
    }
    pivot = [0, 0, -len];
    parent = id;
    lastQ = worldQ;
  }

  // Forked Electric Trident Tail
  const tailFan = b.joint('tail_fan', parent, pivot, turn(16));
  b.beam(tailFan, 'prong_c', glow, [0, 0, 6], [0, 16, -46], 9.5, 8, 'base', 0.62, true);
  b.beam(tailFan, 'prong_l', gold, [0, 0, 2], [-22, 18, -36], 6.4, 5.6, 'base', 0.62, true);
  b.beam(tailFan, 'prong_r', gold, [0, 0, 2], [22, 18, -36], 6.4, 5.6, 'base', 0.62, true);
  b.box(tailFan, 'core', glow, [0, 10, -24], [12, 12, 12], turn(0, 0, 45), 'detail');

  // Serrated Pectoral Storm Wing-Fins (solid overlapping!)
  const finBinds = [];
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    const sp = spine[2];
    const bindQ = sp.worldQ.clone().invert().multiply(turn(4, -s * 12, s * 14));
    const fin = b.joint(`fin_${side}`, sp.id, [s * (sp.w / 2 - 2), 6, -sp.len / 2], bindQ);
    finBinds.push({ id: `fin_${side}`, bindQ, s });
    b.box(fin, 'pauldron', gold, [s * 6, 2, 0], [15, 12, 17], turn(), 'base', true);
    b.beam(fin, 'spar_0', gold, [s * 6, 4, 2], [s * 64, 34, -8], 7.4, 6.4, 'base', 0.62, true);
    b.beam(fin, 'spar_1', glow, [s * 8, 2, -2], [s * 68, 12, -28], 6.2, 5.4, 'base', 0.62, true);
    b.beam(fin, 'spar_2', lapis, [s * 8, -1, -4], [s * 54, -4, -38], 5.6, 5.0, 'detail', 0.75);
    b.box(fin, 'web_0', pris, [s * 24, 12, -12], [36, 4.4, 30], turn(12, s * 10, s * 22), 'base', true);
    b.box(fin, 'web_1', blue, [s * 44, 15, -18], [34, 4.2, 28], turn(10, s * 6, s * 16), 'base', true);
    b.box(fin, 'web_2', glow, [s * 30, 7, -22], [36, 5.2, 26], turn(8, s * 6, s * 12), 'detail');
  }

  // Storm Sea Dragon Head
  const head = b.joint('head', spine[0].id, [0, 4, 4], spine[0].worldQ.clone().invert().multiply(turn(14, 0, 0)));
  const headBind = spine[0].worldQ.clone().invert().multiply(turn(14, 0, 0));
  b.box(head, 'neck_bridge', darkPris, [0, -2, -6], [36, 30, 28], turn(), 'base', true);
  b.box(head, 'skull', lapis, [0, 2, 10], [42, 31, 36], turn(), 'base', true);
  b.box(head, 'snout', pris, [0, -2, 34], [27, 16, 28], turn(), 'base', true);
  b.box(head, 'nose', gold, [0, -3, 48], [28, 12, 10]);
  b.box(head, 'crest', glow, [0, 22, 12], [12, 18, 16], turn(-14), 'base', true);

  const jaw = b.joint('jaw', head, [0, -10, 10], turn(20));
  b.box(jaw, 'hinge', darkPris, [0, -2, 6], [25, 10, 16], turn(), 'base', true);
  b.box(jaw, 'mandible', blue, [0, -4, 24], [21, 7.5, 34], turn(), 'base', true);
  b.box(jaw, 'beard', glow, [0, -9, 28], [9, 12, 12], turn(18), 'detail');

  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    b.box(head, `${side}_socket`, gold, [s * 15, 6, 24], [11.5, 11.5, 11]);
    b.box(head, `${side}_eye`, glow, [s * 16.8, 6.2, 25.8], [8.5, 8.2, 9.2]);
    b.box(head, `${side}_brow`, ivory, [s * 13, 13.5, 28], [25, 5.8, 8.2], turn(0, -s * 10, s * 22));
    b.beam(head, `${side}_cheek_fin`, glow, [s * 18, -2, 8], [s * 34, -5, -16], 5.4, 10.5, 'detail', 0.8);
    b.beam(head, `${side}_horn0`, gold, [s * 12, 16, 10], [s * 20, 38, -10], 7.0, 7.0, 'base', 0.62, true);
    b.beam(head, `${side}_horn1`, glow, [s * 19, 36, -9], [s * 30, 56, -34], 5.6, 5.6, 'base', 0.62, true);
    b.box(jaw, `${side}_fang`, ivory, [s * 7.2, 2.5, 36], [3.4, 7, 3.4], turn(), 'detail');
    b.box(head, `${side}_ufang`, ivory, [s * 9.2, -11, 42], [3.2, 6.5, 3.2], turn(), 'detail');
    const whisker = b.joint(`whisker_${side}`, head, [s * 12, -5, 42]);
    const wc = [[0, 0, 0], [s * 12, 4, 5], [s * 25, 4, -2], [s * 37, -5, -11], [s * 48, -12, -20]];
    for (let i = 1; i < wc.length; i++) {
      b.beam(whisker, `seg_${i}`, i % 2 === 0 ? glow : gold, wc[i - 1], wc[i], 3.4, 3.4, i <= 2 ? 'base' : 'detail', 1.8);
    }
  }

  const legBinds = [];
  for (const [idx, fore] of [[3, true], [8, false]]) {
    const sp = spine[idx];
    for (const s of [-1, 1]) {
      const legId = `${fore ? 'front' : 'rear'}_${s < 0 ? 'l' : 'r'}`;
      const bindQ = sp.worldQ.clone().invert();
      const limb = b.joint(legId, sp.id, [s * (sp.w / 2 - 4), -2, -sp.len / 2], bindQ);
      legBinds.push({ id: legId, bindQ, fore, s });
      const elbow = [s * 16, -12, fore ? 10 : -8];
      const heel = [s * 20, -28, fore ? 22 : 8];
      b.beam(limb, 'arm', darkPris, [0, 0, 0], elbow, 12.5, 12.5, 'base', 0.62, true);
      b.beam(limb, 'fore', lapis, elbow, heel, 10.5, 10.5, 'base', 0.62, true);
      b.box(limb, 'cuff', gold, [heel[0], heel[1] + 2, heel[2] + 3], [14.5, 5.5, 11], turn(), 'detail');
      b.box(limb, 'paw', pris, [heel[0], heel[1] - 1, heel[2] + 6], [14, 7.5, 14], turn(), 'base', true);
      for (const t of [-1, 0, 1]) {
        b.beam(limb, `claw_${t + 1}`, ivory,
          [heel[0] + t * 4.5, heel[1] - 2, heel[2] + 11],
          [heel[0] + t * 7.0, heel[1] - 9, heel[2] + (t === 0 ? 22 : 19)],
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
    makeTrack(tracks, head, dur, (t) => headBind.clone().multiply(turn(roar ? -18 * lift(t) : amp * 0.6 * Math.sin(t), 7 * Math.sin(t))));
    makeTrack(tracks, jaw, dur, (t) => turn(20 + (roar ? 32 * lift(t) ** 2 : 5 * Math.sin(t))));
    for (const s of [-1, 1]) {
      makeTrack(tracks, `whisker_${s < 0 ? 'l' : 'r'}`, dur, (t) => turn(4 * Math.sin(t * 2), s * 7 * Math.sin(t), s * 8 * Math.sin(t)));
    }
    finBinds.forEach(({ id, bindQ, s }) => {
      makeTrack(tracks, id, dur, (t) => bindQ.clone().multiply(turn(roar ? -12 * lift(t) : 4 * Math.cos(t), s * 8 * Math.sin(t), s * (roar ? 20 * lift(t) : 13 * Math.sin(t)))));
    });
    spine.forEach(({ id }, i) => makeTrack(tracks, id, dur, (t) => orient(t, i - 1).invert().multiply(orient(t, i))));
    legBinds.forEach(({ id, bindQ, fore, s }) => {
      const ph = (fore ? 0 : Math.PI) + (s < 0 ? 0 : 0.7);
      makeTrack(tracks, id, dur, (t) => bindQ.clone().multiply(turn(roar && fore ? -28 * lift(t) : 10 * Math.sin(t + ph), 0, s * 5 * Math.sin(t + ph))));
    });
    makeTrack(tracks, tailFan, dur, (t) => turn(16 + 14 * Math.sin(t - 2.6), 20 * Math.sin(t - 2.2)));
    return { schemaVersion: 1, id: `is7mc:abyssal_thunder_leviathan_${name}`, durationSeconds: dur, loop: !roar, tracks, events: [] };
  }

  b.exportModel('abyssal_thunder_leviathan', [animate('idle', 3.4, 3.0), animate('glide', 2.0, 5.5), animate('roar', 1.8, 4.2)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// 3. HUYẾT VIÊM THẦN PHƯỢNG — is7mc:crimson_inferno_phoenix
// Wide-winged Celestial Flame Phoenix with broad 2-joint overlapping fiery wings,
// royal head-crest feathers, golden chest armor & 3 flowing tail streamers.
// ══════════════════════════════════════════════════════════════════════════════
function buildCrimsonInfernoPhoenix() {
  const b = makeBuilder('is7mc:crimson_inferno_phoenix', 'Crimson Inferno Phoenix');
  const crimson = 'red_concrete', plum = 'crimson_hyphae', flame = 'orange_concrete';
  const gold = 'gold_block', ember = 'shroomlight', glow = 'ochre_froglight', ivory = 'bone_block';

  const root = b.joint('root', undefined, [0, 0, 0]);
  const body = b.joint('body', root, [0, 88, 0], turn(-10));
  b.box(body, 'core', plum, [0, 0, 0], [38, 30, 52], turn(), 'base', true);
  b.box(body, 'breast', crimson, [0, 2, 22], [36, 28, 26], turn(), 'base', true);
  b.box(body, 'breast_l', gold, [-14, 4, 24], [14, 20, 14], turn(0, -18, 12), 'detail');
  b.box(body, 'breast_r', gold, [14, 4, 24], [14, 20, 14], turn(0, 18, -12), 'detail');
  b.box(body, 'keel', gold, [0, -9, 20], [26, 16, 28], turn(), 'base', true);
  b.box(body, 'chest_gem', glow, [0, -2, 34], [12, 12, 8], turn(0, 0, 45), 'detail');
  b.box(body, 'back', crimson, [0, 14, -4], [30, 10, 44], turn(), 'base', true);
  b.box(body, 'mantle_l', ember, [-12, 15, -4], [14, 7, 36], turn(4, 10, 14), 'detail');
  b.box(body, 'mantle_r', ember, [12, 15, -4], [14, 7, 36], turn(4, -10, -14), 'detail');

  const neck = b.joint('neck', body, [0, 12, 28], turn(-22));
  b.box(neck, 'seg', crimson, [0, 16, 4], [22, 36, 22], turn(), 'base', true);
  b.box(neck, 'collar', gold, [0, 2, 8], [26, 10, 20], turn(), 'detail');
  b.beam(neck, 'neck_plume_l', flame, [-9, 14, 2], [-18, 24, -16], 5.6, 5.2, 'detail', 0.9);
  b.beam(neck, 'neck_plume_r', flame, [9, 14, 2], [18, 24, -16], 5.6, 5.2, 'detail', 0.9);
  b.beam(neck, 'neck_plume_b', glow, [0, 18, -2], [0, 28, -22], 6.4, 5.0, 'detail', 0.9);

  const head = b.joint('head', neck, [0, 32, 8], turn(28));
  b.box(head, 'skull', crimson, [0, 6, 6], [24, 22, 26], turn(), 'base', true);
  b.beam(head, 'beak_top', gold, [0, 4, 18], [0, -2, 38], 10, 9, 'base', 0.62, true);
  b.beam(head, 'beak_bot', flame, [0, -2, 16], [0, -6, 30], 7.4, 5.6, 'detail', 0.85);
  b.beam(head, 'beak_tip', ivory, [0, -1, 34], [0, -7, 44], 6, 6, 'detail');
  b.box(head, 'eye_l', glow, [-11, 8, 12], [6, 6, 7]);
  b.box(head, 'eye_r', glow, [11, 8, 12], [6, 6, 7]);
  b.beam(head, 'cheek_l', ember, [-11, 3, 6], [-22, 2, -14], 5.2, 7.6, 'detail', 0.85);
  b.beam(head, 'cheek_r', ember, [11, 3, 6], [22, 2, -14], 5.2, 7.6, 'detail', 0.85);
  // Double-tiered royal phoenix crown plumes sweeping back
  b.beam(head, 'crest_c', gold, [0, 14, 2], [0, 36, -34], 7.5, 6.5, 'base', 0.62, true);
  b.beam(head, 'crest_c2', glow, [0, 34, -30], [0, 42, -56], 5.8, 4.8, 'detail', 0.9);
  b.beam(head, 'crest_l', glow, [-6, 14, 0], [-14, 32, -28], 5.5, 5.0, 'detail');
  b.beam(head, 'crest_l2', flame, [-13, 30, -25], [-22, 36, -48], 4.6, 4.2, 'detail', 0.9);
  b.beam(head, 'crest_r', glow, [6, 14, 0], [14, 32, -28], 5.5, 5.0, 'detail');
  b.beam(head, 'crest_r2', flame, [13, 30, -25], [22, 36, -48], 4.6, 4.2, 'detail', 0.9);

  // Broad 2-joint overlapping fiery phoenix wings (~3.2m bind wingspan!)
  const wBinds = {};
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r';
    const wIn = b.joint(`wing_${side}_in`, body, [s * 16, 10, 8], turn(0, -s * 8, s * 16));
    wBinds[wIn] = turn(0, -s * 8, s * 16);
    b.box(wIn, 'pauldron', gold, [s * 6, 3, 0], [16, 11, 18], turn(), 'detail');
    b.beam(wIn, 'spar_a', gold, [0, 0, 6], [s * 38, 14, 0], 9.5, 8.5, 'base', 0.62, true);
    b.beam(wIn, 'spar_b', flame, [s * 36, 13, 0], [s * 70, 20, -8], 8.5, 7.6, 'base', 0.62, true);
    b.box(wIn, 'covert_0', gold, [s * 20, 8.5, -2], [28, 5.2, 16], turn(8, s * 8, 15 * s), 'detail');
    b.box(wIn, 'covert_1', gold, [s * 48, 14.5, -6], [28, 4.8, 14], turn(6, s * 6, 13 * s), 'detail');
    b.box(wIn, 'feath_0', crimson, [s * 24, 4, -18], [40, 4.6, 38], turn(4, s * 8, 14 * s), 'base', true);
    b.box(wIn, 'feath_1', flame, [s * 50, 9, -22], [40, 4.4, 38], turn(3, s * 6, 12 * s), 'base', true);
    b.box(wIn, 'tip_0', glow, [s * 36, 6, -34], [34, 4.4, 24], turn(3, s * 6, 12 * s), 'detail');
    b.beam(wIn, 'pinion_0', ember, [s * 18, 2, -26], [s * 16, 0, -56], 8.2, 4.0, 'detail', 0.9);
    b.beam(wIn, 'pinion_1', glow, [s * 36, 5, -28], [s * 36, 3, -62], 8.2, 4.0, 'detail', 0.9);
    b.beam(wIn, 'pinion_2', flame, [s * 54, 8, -30], [s * 56, 6, -64], 8.0, 4.0, 'detail', 0.9);

    const wOut = b.joint(`wing_${side}_out`, wIn, [s * 68, 19, -8], turn(0, -s * 6, -s * 20));
    wBinds[wOut] = turn(0, -s * 6, -s * 20);
    b.beam(wOut, 'spar_c', ember, [0, 0, 2], [s * 42, 4, -6], 7.4, 6.4, 'base', 0.62, true);
    b.beam(wOut, 'spar_d', glow, [s * 40, 3, -6], [s * 84, -4, -18], 6.0, 5.2, 'base', 0.62, true);
    b.box(wOut, 'covert_a', gold, [s * 20, 4, -4], [28, 4.4, 14], turn(4, s * 6, -4 * s), 'detail');
    b.box(wOut, 'covert_b', ember, [s * 52, 2, -10], [28, 4.0, 12], turn(2, s * 4, -6 * s), 'detail');
    b.box(wOut, 'feath_a', flame, [s * 18, 0, -20], [40, 4.0, 38], turn(2, s * 8, -4 * s), 'base', true);
    b.box(wOut, 'feath_b', ember, [s * 44, -1, -22], [40, 3.8, 36], turn(1, s * 4, -6 * s), 'base', true);
    b.box(wOut, 'feath_c', glow, [s * 68, -3, -24], [34, 3.6, 30], turn(0, s * 2, -8 * s), 'base', true);
    b.box(wOut, 'tip_a', glow, [s * 40, -1, -34], [36, 4.2, 24], turn(1, s * 2, -6 * s), 'detail');
    b.beam(wOut, 'pinion_a', crimson, [s * 16, -1, -28], [s * 18, -2, -62], 8.0, 3.8, 'detail', 0.9);
    b.beam(wOut, 'pinion_b', flame, [s * 36, -1, -30], [s * 42, -3, -64], 7.8, 3.8, 'detail', 0.9);
    b.beam(wOut, 'pinion_c', ember, [s * 56, -2, -30], [s * 66, -4, -62], 7.4, 3.6, 'detail', 0.9);
    b.beam(wOut, 'pinion_d', glow, [s * 74, -4, -22], [s * 96, -8, -36], 6.4, 3.6, 'detail', 0.9);
  }

  // Folded golden talons
  for (const s of [-1, 1]) {
    const leg = b.joint(`leg_${s < 0 ? 'l' : 'r'}`, body, [s * 12, -12, -4]);
    b.beam(leg, 'thigh', plum, [0, 0, 0], [s * 4, -18, -4], 10, 10, 'base', 0.62, true);
    b.beam(leg, 'shin', gold, [s * 4, -16, -4], [s * 4, -32, 6], 6.5, 6.5, 'base', 0.62, true);
    b.box(leg, 'cuff', ember, [s * 4, -28, 3], [9.5, 5, 9.5], turn(), 'detail');
    b.beam(leg, 'claw_0', ivory, [s * 4, -31, 6], [s * 4, -36, 18], 4, 4, 'base');
    b.beam(leg, 'claw_1', ivory, [s * 4, -31, 6], [s * 9, -36, 15], 3.4, 3.4, 'detail');
    b.beam(leg, 'claw_2', ivory, [s * 4, -31, 6], [s * -1, -36, 15], 3.4, 3.4, 'detail');
    b.beam(leg, 'spur', ivory, [s * 4, -30, 5], [s * 4, -34, -8], 3.2, 3.2, 'detail');
  }

  // 3 Flowing Long Phoenix Tail Streamers firmly anchored inside body!
  const tailRoots = [];
  for (const [label, tx, lenSeg, yawOff, mats] of [
    ['c', 0, 44, 0, [crimson, flame, glow]],
    ['l', -12, 38, 16, [plum, flame, gold]],
    ['r', 12, 38, -16, [plum, flame, gold]],
  ]) {
    let tp = body, tpiv = [tx, 6, -20];
    const chain = [];
    for (let i = 0; i < 3; i++) {
      const tid = b.joint(`tail_${label}_${i}`, tp, tpiv, turn(i === 0 ? -12 : -8, i === 0 ? yawOff : 0));
      chain.push({ id: tid, pitch: i === 0 ? -12 : -8, yaw: i === 0 ? yawOff : 0 });
      b.box(tid, 'plume', mats[i], [0, 0, -lenSeg * 0.45], [14 - i * 2, 4.8, lenSeg + 12], turn(), 'base', true);
      if (i >= 1) {
        b.beam(tid, 'barb_l', i === 2 ? glow : gold, [-3, 0, -lenSeg * 0.25], [-16, 2, -lenSeg * 0.72], 4.6, 3.6, 'detail', 0.9);
        b.beam(tid, 'barb_r', i === 2 ? glow : gold, [3, 0, -lenSeg * 0.25], [16, 2, -lenSeg * 0.72], 4.6, 3.6, 'detail', 0.9);
      }
      if (i === 2) {
        b.box(tid, 'eye_ring', gold, [0, 0, -lenSeg], [20, 4.4, 22], turn(0, 45, 0), 'detail');
        b.box(tid, 'eye', glow, [0, 0.3, -lenSeg], [16, 5.2, 18], turn(0, 45, 0), 'detail');
      }
      tp = tid;
      tpiv = [0, 0, -lenSeg * 0.85];
    }
    tailRoots.push(chain);
  }

  function animate(name, dur) {
    const roar = name === 'roar';
    const glide = name === 'glide';
    const tracks = [];
    const lift = (t) => (1 - Math.cos(t)) * 0.5;

    makeTrack(tracks, root, dur, (t) => [0, roar ? 16 * lift(t) : 8 * Math.sin(t), 0], 'TRANSLATION');
    makeTrack(tracks, body, dur, (t) => turn(-10 + (roar ? -16 * lift(t) : 4 * Math.sin(t))));
    makeTrack(tracks, neck, dur, (t) => turn(-22 + (roar ? -14 * lift(t) : 5 * Math.sin(t))));
    makeTrack(tracks, head, dur, (t) => turn(28 + (roar ? -12 * lift(t) : 5 * Math.cos(t)), 6 * Math.sin(t)));
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'l' : 'r';
      const wIn = `wing_${side}_in`, wOut = `wing_${side}_out`;
      const flap = glide ? 26 : (roar ? 32 : 16);
      makeTrack(tracks, wIn, dur, (t) => wBinds[wIn].clone().multiply(turn(roar ? -10 * lift(t) : 5 * Math.cos(t), s * 6 * Math.sin(t), s * (roar ? flap * lift(t) : flap * Math.sin(t)))));
      makeTrack(tracks, wOut, dur, (t) => wBinds[wOut].clone().multiply(turn(0, 0, s * (roar ? 22 * lift(t) : flap * 0.8 * Math.sin(t - 0.7)))));
      makeTrack(tracks, `leg_${side}`, dur, (t) => turn(roar ? -22 * lift(t) : 8 * Math.sin(t)));
    }
    tailRoots.forEach((chain, ci) => {
      chain.forEach(({ id, pitch, yaw }, i) => {
        makeTrack(tracks, id, dur, (t) => turn(pitch + 12 * Math.sin(t - i * 0.65 - ci * 0.3), yaw + 8 * Math.sin(t - i * 0.5)));
      });
    });
    return { schemaVersion: 1, id: `is7mc:crimson_inferno_phoenix_${name}`, durationSeconds: dur, loop: !roar, tracks, events: [] };
  }

  b.exportModel('crimson_inferno_phoenix', [animate('idle', 3.0), animate('glide', 1.8), animate('roar', 1.7)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// 4. HUYỀN VŨ CỰ THÚ — is7mc:obsidian_dread_behemoth
// Colossal Mythic Black Tortoise with domed obsidian-gold fortress shell,
// emerald crystal spires & a rising coiled Spirit Serpent emerging from rear shell.
// ══════════════════════════════════════════════════════════════════════════════
function buildObsidianDreadBehemoth() {
  const b = makeBuilder('is7mc:obsidian_dread_behemoth', 'Obsidian Dread Behemoth');
  const obs = 'obsidian', dark = 'polished_blackstone', slate = 'deepslate_bricks';
  const jade = 'emerald_block', gold = 'gold_block', glow = 'verdant_froglight', ivory = 'bone_block';

  const root = b.joint('root', undefined, [0, 0, 0]);
  const shell = b.joint('shell', root, [0, 56, 0]);
  // Layered domed fortress carapace with hexagonal beveled bumpers & emerald rune bands
  b.box(shell, 'plastron', slate, [0, -10, 0], [82, 18, 102], turn(), 'base', true);
  b.box(shell, 'rim_gold', gold, [0, 0, 0], [92, 12, 112], turn(), 'base', true);
  b.box(shell, 'rim_fl', obs, [-40, 2, 48], [22, 14, 22], turn(0, 45, 0), 'detail');
  b.box(shell, 'rim_fr', obs, [40, 2, 48], [22, 14, 22], turn(0, 45, 0), 'detail');
  b.box(shell, 'rim_bl', obs, [-40, 2, -48], [22, 14, 22], turn(0, 45, 0), 'detail');
  b.box(shell, 'rim_br', obs, [40, 2, -48], [22, 14, 22], turn(0, 45, 0), 'detail');
  b.box(shell, 'rune_l', glow, [-45.5, 4, 0], [5, 8, 52], turn(), 'detail');
  b.box(shell, 'rune_r', glow, [45.5, 4, 0], [5, 8, 52], turn(), 'detail');
  b.box(shell, 'rune_f', glow, [0, 4, 55.5], [40, 8, 5], turn(), 'detail');
  b.box(shell, 'rune_b', glow, [0, 4, -55.5], [40, 8, 5], turn(), 'detail');
  b.box(shell, 'dome_1', dark, [0, 14, 0], [82, 24, 96], turn(), 'base', true);
  b.box(shell, 'scute_fl', slate, [-26, 20, 28], [26, 16, 28], turn(10, 0, 10), 'detail');
  b.box(shell, 'scute_fr', slate, [26, 20, 28], [26, 16, 28], turn(10, 0, -10), 'detail');
  b.box(shell, 'scute_bl', jade, [-26, 20, -28], [26, 16, 28], turn(-10, 0, 10), 'detail');
  b.box(shell, 'scute_br', jade, [26, 20, -28], [26, 16, 28], turn(-10, 0, -10), 'detail');
  b.box(shell, 'dome_2', obs, [0, 29, 0], [64, 18, 76], turn(), 'base', true);
  b.box(shell, 'dome_cap', gold, [0, 40, 0], [42, 10, 50], turn(), 'base', true);
  b.beam(shell, 'spire_c', glow, [0, 40, 0], [0, 74, -4], 12, 12, 'base', 0.62, true);
  b.beam(shell, 'spire_l', jade, [-20, 32, 6], [-32, 58, 2], 9, 9, 'base', 0.62, true);
  b.beam(shell, 'spire_r', jade, [20, 32, 6], [32, 58, 2], 9, 9, 'base', 0.62, true);
  b.beam(shell, 'spire_b', jade, [0, 30, -28], [0, 56, -40], 10, 10, 'detail');
  b.beam(shell, 'spire_f', jade, [0, 30, 26], [0, 52, 36], 8.5, 8.5, 'detail');
  b.beam(shell, 'spire_fl', gold, [-16, 36, 20], [-22, 56, 26], 6.4, 6.4, 'detail', 0.8);
  b.beam(shell, 'spire_fr', gold, [16, 36, 20], [22, 56, 26], 6.4, 6.4, 'detail', 0.8);

  // Armored Dragon-Tortoise Head & Hinged Jaw
  const head = b.joint('head', shell, [0, 0, 50], turn(6));
  b.box(head, 'neck', slate, [0, 0, 8], [32, 26, 28], turn(), 'base', true);
  b.box(head, 'skull', dark, [0, 4, 28], [38, 28, 34], turn(), 'base', true);
  b.box(head, 'brow_plate', gold, [0, 16, 30], [40, 8, 26], turn(), 'base', true);
  b.box(head, 'nose_ridge', gold, [0, 8, 43], [14, 12, 10], turn(-8), 'detail');
  b.box(head, 'cheek_l', jade, [-20, 0, 24], [8, 16, 20], turn(0, -12, 0), 'detail');
  b.box(head, 'cheek_r', jade, [20, 0, 24], [8, 16, 20], turn(0, 12, 0), 'detail');
  b.box(head, 'eye_l', glow, [-14, 6, 41], [9, 8, 9]);
  b.box(head, 'eye_r', glow, [14, 6, 41], [9, 8, 9]);
  b.beam(head, 'horn_l', ivory, [-14, 14, 22], [-24, 30, -2], 7, 7, 'base', 0.62, true);
  b.beam(head, 'horn_r', ivory, [14, 14, 22], [24, 30, -2], 7, 7, 'base', 0.62, true);

  const jaw = b.joint('jaw', head, [0, -6, 24], turn(14));
  b.box(jaw, 'hinge', slate, [0, 0, 2], [28, 12, 14], turn(), 'base', true);
  b.box(jaw, 'mandible', obs, [0, -4, 14], [24, 9, 24], turn(), 'base', true);
  b.box(jaw, 'chin_spike', gold, [0, -10, 22], [10, 9, 10], turn(18), 'detail');
  b.box(jaw, 'fang_l', ivory, [-9, 2, 20], [3.5, 7, 3.5], turn(), 'detail');
  b.box(jaw, 'fang_r', ivory, [9, 2, 20], [3.5, 7, 3.5], turn(), 'detail');

  // 4 Heavy Pillar Tortoise Legs with Shoulder Armor, Knee Spikes, Gold Cuffs & Claws
  const legs = [];
  for (const [isFront, lx, lz] of [
    [true, -38, 34], [true, 38, 34], [false, -38, -36], [false, 38, -36],
  ]) {
    const s = lx < 0 ? -1 : 1;
    const id = `${isFront ? 'front' : 'rear'}_${s < 0 ? 'l' : 'r'}`;
    const leg = b.joint(id, shell, [lx, -8, lz]);
    legs.push({ id, isFront, s });
    b.box(leg, 'pillar', dark, [0, -22, 0], [24, 44, 24], turn(), 'base', true);
    b.box(leg, 'shoulder_pad', jade, [s * 9, -8, 0], [14, 18, 22], turn(0, 0, -s * 14), 'detail');
    b.beam(leg, 'knee_spike', gold, [s * 10, -22, 8], [s * 20, -24, 18], 6.4, 6.4, 'detail', 0.85);
    b.box(leg, 'cuff', gold, [0, -34, 0], [26, 7, 26], turn(), 'detail');
    b.box(leg, 'foot', slate, [0, -42, 4], [25, 10, 26], turn(), 'base', true);
    for (const t of [-1, 0, 1]) {
      b.beam(leg, `claw_${t + 1}`, ivory, [t * 7, -43, 14], [t * 8, -46, 24], 4, 4, t === 0 ? 'base' : 'detail');
    }
  }

  // Rising Coiled Spirit Serpent emerging cleanly from inside rear shell!
  const sPts = [
    new Vector3(0, 6, -42),
    new Vector3(26, 28, -68),
    new Vector3(36, 62, -78),
    new Vector3(12, 98, -70),
    new Vector3(-18, 128, -56),
    new Vector3(-12, 152, -32),
  ];
  const sCurve = new CatmullRomCurve3(sPts, false, 'centripetal', 0.5);
  const SSEGS = 6;
  const spPts = sCurve.getSpacedPoints(SSEGS);
  const serpent = [];
  let spParent = shell, spPivot = [spPts[0].x, spPts[0].y, spPts[0].z], lastSQ = turn();
  for (let i = 0; i < SSEGS; i++) {
    const p0 = spPts[i], p1 = spPts[i + 1];
    const len = p0.distanceTo(p1);
    const w = 22 - i * 1.4;
    const worldQ = b.segQ(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
    const id = b.joint('serp_' + i, spParent, spPivot, lastSQ.clone().invert().multiply(worldQ));
    serpent.push({ id, worldQ, len, w });
    const zf = i % 2 === 0 ? 0.55 : -0.55;
    b.box(id, 'body', i % 2 === 0 ? jade : obs, [0, 0, -len / 2], [w + zf, w * 0.9 - zf * 0.6, len + 18], turn(), 'base', true);
    b.box(id, 'belly', glow, [0, -w * 0.36 - zf * 0.25, -len / 2], [w * 0.72, w * 0.32, len + 15], turn(), 'detail');
    b.beam(id, 'fin', i % 2 === 0 ? gold : glow, [0, w * 0.35, -len * 0.25], [0, w * 0.95, -len * 0.75], 4.8, 4.4, 'detail', 0.85);
    if (i === 2 || i === 4) {
      b.box(id, 'ring', gold, [0, 0, -len / 2], [w + 4, w * 0.95, 6], turn(), 'detail');
    }
    spPivot = [0, 0, -len];
    spParent = id;
    lastSQ = worldQ;
  }
  const sHead = b.joint('serp_head', spParent, spPivot, lastSQ.clone().invert().multiply(turn(10, 12, 0)));
  const sHeadBind = lastSQ.clone().invert().multiply(turn(10, 12, 0));
  b.box(sHead, 'skull', jade, [0, 2, 10], [26, 20, 28], turn(), 'base', true);
  b.box(sHead, 'snout', obs, [0, 0, 28], [18, 12, 18], turn(), 'base', true);
  b.box(sHead, 'throat_gem', glow, [0, -8, 12], [10, 10, 12], turn(0, 45, 0), 'detail');
  b.box(sHead, 'jaw_base', slate, [0, -8, 22], [16, 7, 22], turn(14), 'detail');
  b.box(sHead, 'fang_l', ivory, [-6.2, -5.5, 31], [2.8, 6.2, 2.8], turn(), 'detail');
  b.box(sHead, 'fang_r', ivory, [6.2, -5.5, 31], [2.8, 6.2, 2.8], turn(), 'detail');
  b.beam(sHead, 'tongue_l', 'red_concrete', [0, -4, 30], [-6, -7, 45], 2.2, 1.8, 'detail', 1.2);
  b.beam(sHead, 'tongue_r', 'red_concrete', [0, -4, 30], [6, -7, 45], 2.2, 1.8, 'detail', 1.2);
  b.box(sHead, 'brow_l', gold, [-9, 9, 18], [10, 4.5, 10], turn(0, -10, 18), 'detail');
  b.box(sHead, 'brow_r', gold, [9, 9, 18], [10, 4.5, 10], turn(0, 10, -18), 'detail');
  b.box(sHead, 'eye_l', glow, [-11, 4, 18], [6, 6, 7]);
  b.box(sHead, 'eye_r', glow, [11, 4, 18], [6, 6, 7]);
  b.beam(sHead, 'horn_l', gold, [-8, 10, 4], [-14, 26, -16], 5, 5, 'detail');
  b.beam(sHead, 'horn_r', gold, [8, 10, 4], [14, 26, -16], 5, 5, 'detail');

  function animate(name, dur) {
    const roar = name === 'roar';
    const glide = name === 'glide';
    const tracks = [];
    const lift = (t) => (1 - Math.cos(t)) * 0.5;

    makeTrack(tracks, root, dur, (t) => [0, roar ? 6 * lift(t) : glide ? 6 * Math.abs(Math.sin(t)) : 2.5 * Math.sin(t), 0], 'TRANSLATION');
    makeTrack(tracks, shell, dur, (t) => turn(roar ? -6 * lift(t) : 2 * Math.sin(t)));
    makeTrack(tracks, head, dur, (t) => turn(6 + (roar ? -16 * lift(t) : 4 * Math.sin(t)), 6 * Math.sin(t)));
    makeTrack(tracks, jaw, dur, (t) => turn(14 + (roar ? 28 * lift(t) ** 2 : 3 * Math.sin(t))));
    legs.forEach(({ id, isFront, s }) => {
      const ph = (isFront ? 0 : Math.PI) + (s < 0 ? 0 : Math.PI * 0.5);
      makeTrack(tracks, id, dur, (t) => turn(glide ? 18 * Math.sin(t + ph) : 2 * Math.sin(t + ph)));
    });
    const wave = (t, i) => Math.sin(t - i * 0.55) + Math.sin(i * 0.55);
    const orient = (t, i) => (i < 0 ? turn() : serpent[i].worldQ.clone().multiply(turn((roar ? 6 : 3.5) * wave(t, i), (roar ? 8 : 4.5) * wave(t, i + 1))));
    serpent.forEach(({ id }, i) => makeTrack(tracks, id, dur, (t) => orient(t, i - 1).invert().multiply(orient(t, i))));
    makeTrack(tracks, sHead, dur, (t) => sHeadBind.clone().multiply(turn(roar ? -16 * lift(t) : 5 * Math.sin(t), 10 * Math.cos(t))));
    return { schemaVersion: 1, id: `is7mc:obsidian_dread_behemoth_${name}`, durationSeconds: dur, loop: !roar, tracks, events: [] };
  }

  b.exportModel('obsidian_dread_behemoth', [animate('idle', 3.4), animate('glide', 1.8), animate('roar', 1.7)]);
}

buildEmeraldSkySovereign();
buildAbyssalThunderLeviathan();
buildCrimsonInfernoPhoenix();
buildObsidianDreadBehemoth();
