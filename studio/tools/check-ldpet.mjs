import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { OBB } from 'three/examples/jsm/math/OBB.js';

const archivePath = process.argv[2];
if (!archivePath) {
  console.error('Usage: node check-ldpet.mjs <path-to.ldpet> [seedPartId]');
  process.exit(1);
}
const data = unzipSync(readFileSync(archivePath));
const json = (name) => JSON.parse(strFromU8(data[name]));
const manifest = json('manifest.json');
const model = json('model.json');
assert.equal(manifest.formatVersion, 1);
assert.equal(manifest.modelId, model.id);
assert.equal(model.schemaVersion, 1);

const { bones, parts, animations } = model;
assert.equal(new Set(bones.map((b) => b.id)).size, bones.length, 'Duplicate bone ID');
assert.equal(new Set(parts.map((p) => p.id)).size, parts.length, 'Duplicate part ID');
assert(parts.length > 0 && parts.length <= 200, `Unexpected part count: ${parts.length}`);

const base = parts.filter((p) => p.lodGroup === 'base');
const far = base.filter((p) => p.far === true);
const seedId = process.argv[3] ?? (far.length > 0 ? far[0].id : base[0].id);
const matrix = (v, q, s) => new Matrix4().compose(new Vector3(...v), q, new Vector3(...s));
const local = parts.map((p) => matrix(p.translation, new Quaternion(...p.rotation), p.scale));
const unit = new OBB(new Vector3(), new Vector3(0.5, 0.5, 0.5));
const bounds = new Box3();

const animFiles = Object.keys(data).filter((n) => n.startsWith('animations/')).sort();
assert(animFiles.length > 0, 'No animation clips found');

let frames = 0;
for (const name of animFiles) {
  const clip = json(name);
  assert(animations.includes(clip.id), `Unlisted clip ${clip.id}`);
  const tracks = new Map(clip.tracks.map((t) => [t.bone, t]));
  // Check frame samples (0, mid-points, end) across the entire clip
  for (let frame = 0; frame <= 24; frame++) {
    const uClip = frame / 24;
    const tSec = clip.durationSeconds * uClip;
    const pose = new Map();
    for (const b of bones) {
      const tr = tracks.get(b.id);
      let pos = b.pivot;
      let q = new Quaternion(...(b.rotation ?? [0, 0, 0, 1]));
      if (tr) {
        const keys = tr.keys;
        let a = keys[0], c = keys[keys.length - 1];
        for (let i = 1; i < keys.length; i++) {
          if (tSec <= keys[i].t + 1e-9) { a = keys[i - 1]; c = keys[i]; break; }
        }
        const span = c.t - a.t;
        const u = span <= 1e-9 ? 0 : Math.max(0, Math.min(1, (tSec - a.t) / span));
        if (tr.channel === 'ROTATION') {
          q = new Quaternion(...a.value).slerp(new Quaternion(...c.value), u);
        } else if (tr.channel === 'TRANSLATION') {
          pos = new Vector3(...a.value).lerp(new Vector3(...c.value), u).toArray();
        }
      }
      pose.set(b.id, (b.parent ? pose.get(b.parent).clone() : new Matrix4()).multiply(matrix(pos, q, b.scale ?? [1, 1, 1])));
    }
    const boxes = new Map(parts.map((p, i) => {
      const world = pose.get(p.bone).clone().multiply(local[i]);
      if (frames === 0) bounds.union(new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5)).applyMatrix4(world));
      return [p.id, unit.clone().applyMatrix4(world)];
    }));
    const groups = far.length > 0
      ? [['far', far], ['base', base], ['full', parts]]
      : [['base', base], ['full', parts]];
    for (const [label, group] of groups) {
      const remaining = new Set(group.map((p) => p.id));
      const connected = [seedId];
      assert(remaining.delete(seedId), `Seed ${seedId} missing in ${label}`);
      for (const id of connected) {
        for (const other of remaining) {
          if (boxes.get(id).intersectsOBB(boxes.get(other))) {
            remaining.delete(other);
            connected.push(other);
          }
        }
      }
      assert.equal(remaining.size, 0, `${archivePath} ${clip.id} f=${frame} (${label}) detached: ${[...remaining].join(', ')}`);
    }
    frames++;
  }
}

console.log(JSON.stringify({
  id: model.id,
  bones: bones.length,
  far: far.length,
  base: base.length,
  full: parts.length,
  clips: animFiles.length,
  frames,
  bindMaxY: +bounds.max.y.toFixed(3),
  bindSize: bounds.getSize(new Vector3()).toArray().map((n) => +n.toFixed(3)),
}));
