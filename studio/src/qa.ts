import * as THREE from 'three';

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];

export interface QaPart {
  id: string;
  bone: string;
  type: 'block' | 'item';
  blockState?: string;
  itemMaterial?: string;
  translation: Vec3;
  rotation: Quat;
  scale: Vec3;
  origin?: 'center' | 'corner';
  lodGroup: string;
  far?: boolean;
}

export interface QaBone {
  id: string;
  parent?: string;
  pivot: Vec3;
  rotation?: Quat;
  scale?: Vec3;
}

export interface QaTrack {
  bone: string;
  channel: 'TRANSLATION' | 'ROTATION' | 'SCALE';
  interpolation?: 'LINEAR' | 'SMOOTHSTEP' | 'CATMULLROM' | 'EASE_IN_OUT' | 'STEP';
  keys: { t: number; value: Vec3 | Quat }[];
}

export interface QaClip {
  id: string;
  durationSeconds: number;
  loop: boolean;
  tracks: QaTrack[];
}

export interface QaModel {
  id: string;
  bones: QaBone[];
  parts: QaPart[];
}

export interface QaReport {
  ok: boolean;
  score: number;
  errors: string[];
  warnings: string[];
  stats: {
    bones: number;
    farParts: number;
    baseParts: number;
    fullParts: number;
    animatedBones: number;
    staticBones: string[];
    clipCount: number;
    seamIssues: number;
    coplanarPairs: number;
    detachedParts: string[];
  };
}

function finiteArr(a: number[]): boolean {
  return a.every((x) => Number.isFinite(x));
}

function buildWorldBoxes(model: QaModel): { id: string; box: THREE.Box3 }[] {
  const boneMats = new Map<string, THREE.Matrix4>();
  const byId = new Map(model.bones.map((b) => [b.id, b]));
  const solve = (bone: QaBone): THREE.Matrix4 => {
    const cached = boneMats.get(bone.id);
    if (cached) return cached;
    const q = bone.rotation ? new THREE.Quaternion(...bone.rotation) : new THREE.Quaternion();
    const s = bone.scale ? new THREE.Vector3(...bone.scale) : new THREE.Vector3(1, 1, 1);
    const local = new THREE.Matrix4().compose(new THREE.Vector3(...bone.pivot), q, s);
    const parent = bone.parent ? byId.get(bone.parent) : undefined;
    const world = parent ? solve(parent).clone().multiply(local) : local;
    boneMats.set(bone.id, world);
    return world;
  };
  for (const b of model.bones) solve(b);

  const unitCorners = [
    new THREE.Vector3(-0.5, -0.5, -0.5),
    new THREE.Vector3(0.5, -0.5, -0.5),
    new THREE.Vector3(-0.5, 0.5, -0.5),
    new THREE.Vector3(0.5, 0.5, -0.5),
    new THREE.Vector3(-0.5, -0.5, 0.5),
    new THREE.Vector3(0.5, -0.5, 0.5),
    new THREE.Vector3(-0.5, 0.5, 0.5),
    new THREE.Vector3(0.5, 0.5, 0.5),
  ];

  const out: { id: string; box: THREE.Box3 }[] = [];
  for (const p of model.parts) {
    const parentMat = boneMats.get(p.bone) ?? new THREE.Matrix4();
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...p.translation),
      new THREE.Quaternion(...p.rotation),
      new THREE.Vector3(...p.scale)
    );
    const wm = parentMat.clone().multiply(local);
    const box = new THREE.Box3();
    for (const c of unitCorners) {
      const pt = c.clone();
      if (p.type === 'block' && p.origin === 'corner') pt.addScalar(0.5);
      pt.applyMatrix4(wm);
      box.expandByPoint(pt);
    }
    box.expandByScalar(0.025);
    out.push({ id: p.id, box });
  }
  return out;
}

function countCoplanarPairs(model: QaModel): number {
  const byBone = new Map<string, QaPart[]>();
  for (const p of model.parts) {
    if (p.type !== 'block') continue;
    const arr = byBone.get(p.bone) ?? [];
    arr.push(p);
    byBone.set(p.bone, arr);
  }
  let pairs = 0;
  const epsPlane = 0.0012;
  const epsOverlap = 0.002;
  for (const group of byBone.values()) {
    const meta = group.map((p) => {
      const q = new THREE.Quaternion(...p.rotation).normalize();
      const m = new THREE.Matrix4().makeRotationFromQuaternion(q).elements;
      const axes = [
        new THREE.Vector3(m[0], m[1], m[2]),
        new THREE.Vector3(m[4], m[5], m[6]),
        new THREE.Vector3(m[8], m[9], m[10]),
      ];
      const s = new THREE.Vector3(...p.scale);
      const c = new THREE.Vector3(...p.translation);
      if (p.origin === 'corner') {
        c.addScaledVector(axes[0], s.x * 0.5);
        c.addScaledVector(axes[1], s.y * 0.5);
        c.addScaledVector(axes[2], s.z * 0.5);
      }
      return { c, axes, s: [s.x, s.y, s.z], rad: s.length() * 0.5 };
    });
    for (let i = 0; i < meta.length; i++) {
      const a = meta[i];
      for (let j = 0; j < i; j++) {
        const b = meta[j];
        const d = b.c.clone().sub(a.c);
        if (d.length() > a.rad + b.rad + epsPlane) continue;
        let hit = false;
        for (let ax = 0; ax < 3 && !hit; ax++) {
          const n = a.axes[ax];
          let bx = -1;
          let best = 0;
          for (let k = 0; k < 3; k++) {
            const dot = Math.abs(n.dot(b.axes[k]));
            if (dot > best) {
              best = dot;
              bx = k;
            }
          }
          if (best < 0.9995 || bx < 0) continue;
          for (const sgA of [-1, 1]) {
            for (const sgB of [-1, 1]) {
              const pa = n.dot(a.c) + sgA * a.s[ax] * 0.5;
              const pb = n.dot(b.c) + sgB * b.s[bx] * 0.5;
              if (Math.abs(pa - pb) >= epsPlane) continue;
              let overlap = true;
              for (let k = 0; k < 3; k++) {
                if (k === ax) continue;
                const t = a.axes[k];
                const td = Math.abs(t.dot(d));
                let spanB = 0;
                for (let m = 0; m < 3; m++) {
                  if (m !== bx) spanB += Math.abs(t.dot(b.axes[m])) * b.s[m] * 0.5;
                }
                if (td >= a.s[k] * 0.5 + spanB - epsOverlap) {
                  overlap = false;
                  break;
                }
              }
              if (overlap) {
                pairs++;
                hit = true;
                break;
              }
            }
            if (hit) break;
          }
        }
      }
    }
  }
  return pairs;
}

export function runRigQa(model: QaModel, clips: Record<string, QaClip>): QaReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const b of model.bones) {
    if (!finiteArr(b.pivot) || (b.rotation && !finiteArr(b.rotation)) || (b.scale && !finiteArr(b.scale))) {
      errors.push(`Bone "${b.id}" chứa giá trị NaN/null`);
    }
  }
  for (const p of model.parts) {
    if (!finiteArr(p.translation) || !finiteArr(p.rotation) || !finiteArr(p.scale)) {
      errors.push(`Part "${p.id}" chứa giá trị NaN/null`);
    }
    if (p.scale.some((v) => v <= 0)) {
      errors.push(`Part "${p.id}" có scale <= 0`);
    }
  }

  const seenParts = new Set<string>();
  for (const p of model.parts) {
    if (seenParts.has(p.id)) errors.push(`Trùng ID part: "${p.id}"`);
    seenParts.add(p.id);
  }

  const clipList = Object.values(clips);
  const glideClip = clipList.find((c) => c.id.toLowerCase().includes('glide')) ?? clipList[0];
  const animatedSet = new Set<string>();
  if (glideClip) {
    for (const tr of glideClip.tracks) animatedSet.add(tr.bone);
  }
  const staticBones = model.bones.map((b) => b.id).filter((id) => !animatedSet.has(id));
  if (clipList.length > 0 && staticBones.length > 0) {
    warnings.push(`${staticBones.length} bone tĩnh: ${staticBones.slice(0, 5).join(', ')}${staticBones.length > 5 ? '…' : ''}`);
  }

  let seamIssues = 0;
  for (const clip of clipList) {
    for (const tr of clip.tracks) {
      if (!tr.keys.length) continue;
      for (const k of tr.keys) {
        if (!Number.isFinite(k.t) || !finiteArr(k.value)) {
          errors.push(`Keyframe NaN trong ${clip.id}/${tr.bone}`);
          break;
        }
      }
      if (clip.loop && tr.keys.length >= 2) {
        const v0 = tr.keys[0].value;
        const v1 = tr.keys[tr.keys.length - 1].value;
        if (tr.channel === 'ROTATION' && v0.length === 4 && v1.length === 4) {
          const dot = Math.abs(v0[0] * v1[0] + v0[1] * v1[1] + v0[2] * v1[2] + v0[3] * v1[3]);
          if (dot < 0.9998) {
            seamIssues++;
            warnings.push(`Lệch seam rotation: ${clip.id.split(':').pop()}/${tr.bone}`);
          }
        } else {
          const err = Math.max(...v0.map((n, i) => Math.abs(n - (v1[i] ?? 0))));
          if (err > 1e-4) {
            seamIssues++;
            warnings.push(`Lệch seam vector: ${clip.id.split(':').pop()}/${tr.bone}`);
          }
        }
      }
    }
  }

  const detachedParts: string[] = [];
  if (model.parts.length > 1) {
    const boxes = buildWorldBoxes(model);
    const visited = new Set<number>([0]);
    const queue = [0];
    while (queue.length > 0) {
      const i = queue.shift()!;
      for (let j = 0; j < boxes.length; j++) {
        if (!visited.has(j) && boxes[i].box.intersectsBox(boxes[j].box)) {
          visited.add(j);
          queue.push(j);
        }
      }
    }
    for (let i = 0; i < boxes.length; i++) {
      if (!visited.has(i)) detachedParts.push(boxes[i].id);
    }
    if (detachedParts.length > 0) {
      warnings.push(`${detachedParts.length} part tách rời: ${detachedParts.slice(0, 4).join(', ')}${detachedParts.length > 4 ? '…' : ''}`);
    }
  }

  const coplanarPairs = countCoplanarPairs(model);
  if (coplanarPairs > 0) {
    warnings.push(`${coplanarPairs} cặp mặt trùng phẳng (nguy cơ z-fighting)`);
  }

  const baseParts = model.parts.filter((p) => (p.lodGroup || 'base') === 'base').length;
  const farParts = model.parts.filter((p) => p.far === true).length;
  let score = 100;
  score -= errors.length * 25;
  score -= Math.min(20, staticBones.length * 3);
  score -= Math.min(20, seamIssues * 5);
  score -= Math.min(24, detachedParts.length * 6);
  score -= Math.min(18, coplanarPairs * 3);
  if (farParts === 0 && model.parts.length >= 24) score -= 4;
  score = Math.max(0, Math.min(100, score));

  return {
    ok: errors.length === 0 && staticBones.length === 0 && seamIssues === 0 && detachedParts.length === 0 && coplanarPairs === 0,
    score,
    errors,
    warnings,
    stats: {
      bones: model.bones.length,
      farParts,
      baseParts,
      fullParts: model.parts.length,
      animatedBones: animatedSet.size,
      staticBones,
      clipCount: clipList.length,
      seamIssues,
      coplanarPairs,
      detachedParts,
    },
  };
}
