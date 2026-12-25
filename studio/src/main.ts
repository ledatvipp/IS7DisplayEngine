import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { unzipSync, zipSync } from 'fflate';
import { BLOCK_PALETTE, blockHexColor, blockMaterials, waitAllTextures } from './materials';
import { runRigQa, type QaReport } from './qa';
import { GENERATOR_PALETTES, generateStudioCreature, type GeneratorArchetype } from './generator';
import './style.css';

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];
type Part = {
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
};
type Bone = { id: string; parent?: string; pivot: Vec3; rotation?: Quat; scale?: Vec3 };
type Track = {
  bone: string;
  channel: 'TRANSLATION' | 'ROTATION' | 'SCALE';
  interpolation?: 'LINEAR' | 'SMOOTHSTEP' | 'CATMULLROM' | 'EASE_IN_OUT' | 'STEP';
  keys: { t: number; value: Vec3 | Quat }[];
};
type Clip = { schemaVersion: 1; id: string; durationSeconds: number; loop: boolean; tracks: Track[]; events: unknown[] };
type Model = {
  schemaVersion: 1;
  id: string;
  displayName: string;
  units: 'block';
  basis: 'engine_y_up_z_forward';
  bones: Bone[];
  parts: Part[];
  animations: string[];
};
type ArchiveMeta = { name: string; file: string; sizeBytes: number; mtimeMs: number };
type Snapshot = { model: Model; clips: Record<string, Clip>; activeClipId: string };

const identity: Quat = [0, 0, 0, 1];
const cloneQuat = (q: Quat): Quat => [q[0], q[1], q[2], q[3]];
const deepClone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

let model: Model = {
  schemaVersion: 1,
  id: 'studio:calibration',
  displayName: 'Studio Calibration',
  units: 'block',
  basis: 'engine_y_up_z_forward',
  bones: [{ id: 'root', pivot: [0, 0, 0], rotation: identity, scale: [1, 1, 1] }],
  parts: [],
  animations: ['studio:idle'],
};
let clips: Record<string, Clip> = {
  'studio:idle': {
    schemaVersion: 1,
    id: 'studio:idle',
    durationSeconds: 2,
    loop: true,
    tracks: [
      {
        bone: 'root',
        channel: 'ROTATION',
        keys: [
          { t: 0, value: identity },
          { t: 1, value: [0, 0.087156, 0, 0.996195] },
          { t: 2, value: identity },
        ],
      },
    ],
    events: [],
  },
};
let activeArchiveFile = '';
let activeClipId = 'studio:idle';
let prevClipId = '';
let prevClipTime = 0;
let clipBlend = 1;
const BLEND_DURATION_SEC = 0.35;

let selected = '';
let selectedKind: 'part' | 'bone' = 'part';
let currentTime = 0;
let playing = false;
let playbackSpeed = 1;
let transformMode: 'translate' | 'rotate' | 'scale' = 'translate';
let lodMode: 'full' | 'base' | 'far' = 'full';
let showBones = false;
let turntable = false;
let showGrid = true;
let treeQuery = '';
let lastQa: QaReport | null = null;
let keyChannel: 'ROTATION' | 'TRANSLATION' | 'SCALE' = 'ROTATION';
let lightingPreset: 'studio' | 'day' | 'night' | 'warm' = 'studio';
let fpsFrames = 0;
let fpsLastTime = performance.now();
let currentFps = 0;

const undoStack: Snapshot[] = [];
const redoStack: Snapshot[] = [];
const MAX_UNDO = 40;

// ── Three.js Stage ──────────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color('#090f18');
const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 200);
camera.position.set(3, 2.4, 4);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0.35, 0);

const transform = new TransformControls(camera, renderer.domElement);
scene.add(transform.getHelper());

const root = new THREE.Group();
scene.add(root);

const grid = new THREE.GridHelper(12, 24, 0x385269, 0x162432);
grid.position.y = -0.02;
scene.add(grid);

const shadowFloor = new THREE.Mesh(
  new THREE.CircleGeometry(6.5, 48),
  new THREE.ShadowMaterial({ opacity: 0.28 })
);
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.position.y = -0.021;
shadowFloor.receiveShadow = true;
scene.add(shadowFloor);

// 3-point + rim lighting with switchable presets
const hemiLight = new THREE.HemisphereLight(0xc2dcf2, 0x4c423b, 1.38);
scene.add(hemiLight);
const keyLight = new THREE.DirectionalLight(0xffe7c4, 2.45);
keyLight.position.set(4.5, 6.5, 5.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.normalBias = 0.004;
keyLight.shadow.bias = -0.0001;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x88c8ff, 1.15);
fillLight.position.set(-4.5, 2.4, -2.5);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffcb8c, 0.95);
rimLight.position.set(-1.5, 3.6, -5.5);
scene.add(rimLight);

function applyLightingPreset(preset: typeof lightingPreset): void {
  lightingPreset = preset;
  switch (preset) {
    case 'day':
      scene.background = new THREE.Color('#7fa9d9');
      hemiLight.color.setHex(0xd8ecff);
      hemiLight.groundColor.setHex(0x6e6a5c);
      hemiLight.intensity = 1.65;
      keyLight.color.setHex(0xfff5dc);
      keyLight.intensity = 2.65;
      fillLight.color.setHex(0xa8d4ff);
      fillLight.intensity = 0.95;
      rimLight.color.setHex(0xfff0d1);
      rimLight.intensity = 0.55;
      renderer.toneMappingExposure = 1.0;
      break;
    case 'night':
      scene.background = new THREE.Color('#060911');
      hemiLight.color.setHex(0x526e9e);
      hemiLight.groundColor.setHex(0x161c28);
      hemiLight.intensity = 0.72;
      keyLight.color.setHex(0x9bc0ff);
      keyLight.intensity = 1.05;
      fillLight.color.setHex(0x4b72b5);
      fillLight.intensity = 0.65;
      rimLight.color.setHex(0x88a9ff);
      rimLight.intensity = 0.8;
      renderer.toneMappingExposure = 1.12;
      break;
    case 'warm':
      scene.background = new THREE.Color('#191216');
      hemiLight.color.setHex(0xffd2a6);
      hemiLight.groundColor.setHex(0x462d28);
      hemiLight.intensity = 1.18;
      keyLight.color.setHex(0xffbf75);
      keyLight.intensity = 2.4;
      fillLight.color.setHex(0xc295ff);
      fillLight.intensity = 0.95;
      rimLight.color.setHex(0xff9257);
      rimLight.intensity = 1.15;
      renderer.toneMappingExposure = 1.05;
      break;
    case 'studio':
    default:
      scene.background = new THREE.Color('#0b111a');
      hemiLight.color.setHex(0xc2dcf2);
      hemiLight.groundColor.setHex(0x4c423b);
      hemiLight.intensity = 1.38;
      keyLight.color.setHex(0xffe7c4);
      keyLight.intensity = 2.45;
      fillLight.color.setHex(0x88c8ff);
      fillLight.intensity = 1.15;
      rimLight.color.setHex(0xffcb8c);
      rimLight.intensity = 0.95;
      renderer.toneMappingExposure = 1.06;
      break;
  }
  const sel = document.querySelector<HTMLSelectElement>('#light-select');
  if (sel) sel.value = preset;
}

const skeletonGroup = new THREE.Group();
skeletonGroup.renderOrder = 999;
skeletonGroup.visible = false;
scene.add(skeletonGroup);

const handles = new Map<string, THREE.Mesh>();
const boneGroups = new Map<string, THREE.Group>();
let pointerDown = { x: 0, y: 0 };

// ── Helpers ─────────────────────────────────────────────────────────────────
const readVec = (value: unknown, fallback: Vec3): Vec3 => {
  if (Array.isArray(value) && value.length === 3) return value.map(Number) as Vec3;
  if (value && typeof value === 'object' && 'x' in value && 'y' in value && 'z' in value) {
    const v = value as { x: number; y: number; z: number };
    return [Number(v.x), Number(v.y), Number(v.z)];
  }
  return fallback;
};
const readQuat = (value: unknown): Quat => {
  if (Array.isArray(value) && value.length === 4) return value.map(Number) as Quat;
  if (value && typeof value === 'object' && 'x' in value && 'y' in value && 'z' in value && 'w' in value) {
    const q = value as { x: number; y: number; z: number; w: number };
    return [Number(q.x), Number(q.y), Number(q.z), Number(q.w)];
  }
  return cloneQuat(identity);
};
const asPart = (p: Partial<Part>): Part => ({
  id: String(p.id),
  bone: String(p.bone ?? 'root'),
  type: p.type === 'item' ? 'item' : 'block',
  blockState: p.blockState,
  itemMaterial: p.itemMaterial,
  translation: readVec(p.translation, [0, 0, 0]),
  rotation: readQuat(p.rotation),
  scale: readVec(p.scale, [1, 1, 1]),
  origin: p.origin === 'corner' ? 'corner' : 'center',
  lodGroup: String(p.lodGroup ?? 'base'),
  ...(p.far === true ? { far: true } : {}),
});
const asBone = (b: Partial<Bone>): Bone => ({
  id: String(b.id),
  parent: b.parent ? String(b.parent) : undefined,
  pivot: readVec(b.pivot, [0, 0, 0]),
  rotation: readQuat(b.rotation),
  scale: readVec(b.scale, [1, 1, 1]),
});

function setStatus(text: string): void {
  const el = document.querySelector('#status');
  if (el) el.textContent = text;
}
function setField(id: string, value: number): void {
  const el = document.querySelector<HTMLInputElement>(`#${id}`);
  if (el) el.value = value.toFixed(3);
}
function selectedObject(): THREE.Object3D | undefined {
  return selectedKind === 'bone' ? boneGroups.get(selected) : handles.get(selected);
}

// ── Undo / Redo ─────────────────────────────────────────────────────────────
function pushUndo(): void {
  undoStack.push({ model: deepClone(model), clips: deepClone(clips), activeClipId });
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack.length = 0;
  updateUndoButtons();
}
function updateUndoButtons(): void {
  const u = document.querySelector<HTMLButtonElement>('#undo');
  const r = document.querySelector<HTMLButtonElement>('#redo');
  if (u) u.disabled = undoStack.length === 0;
  if (r) r.disabled = redoStack.length === 0;
}
function undo(): void {
  const prev = undoStack.pop();
  if (!prev) return;
  redoStack.push({ model: deepClone(model), clips: deepClone(clips), activeClipId });
  model = prev.model;
  clips = prev.clips;
  activeClipId = prev.activeClipId;
  renderModel();
  updateUndoButtons();
  setStatus('Đã hoàn tác (Undo)');
}
function redo(): void {
  const next = redoStack.pop();
  if (!next) return;
  undoStack.push({ model: deepClone(model), clips: deepClone(clips), activeClipId });
  model = next.model;
  clips = next.clips;
  activeClipId = next.activeClipId;
  renderModel();
  updateUndoButtons();
  setStatus('Đã làm lại (Redo)');
}

// ── Skeleton Overlay ────────────────────────────────────────────────────────
const jointGeo = new THREE.OctahedronGeometry(0.036, 0);
const jointMat = new THREE.MeshBasicMaterial({ color: 0x67d4e8, depthTest: false, transparent: true, opacity: 0.9 });
const jointSelMat = new THREE.MeshBasicMaterial({ color: 0xffb347, depthTest: false, transparent: true, opacity: 1 });
const boneLineMat = new THREE.LineBasicMaterial({ color: 0x67d4e8, depthTest: false, transparent: true, opacity: 0.72 });

function updateSkeletonOverlay(): void {
  skeletonGroup.visible = showBones;
  if (!showBones) return;
  while (skeletonGroup.children.length) {
    const ch = skeletonGroup.children.pop()!;
    if (ch instanceof THREE.Line) ch.geometry.dispose();
  }
  root.updateMatrixWorld(true);
  const posMap = new Map<string, THREE.Vector3>();
  for (const b of model.bones) {
    const g = boneGroups.get(b.id);
    if (!g) continue;
    const wp = new THREE.Vector3();
    g.getWorldPosition(wp);
    posMap.set(b.id, wp);
    const marker = new THREE.Mesh(jointGeo, selectedKind === 'bone' && selected === b.id ? jointSelMat : jointMat);
    marker.position.copy(wp);
    marker.renderOrder = 1000;
    skeletonGroup.add(marker);
  }
  const linePts: THREE.Vector3[] = [];
  for (const b of model.bones) {
    if (!b.parent) continue;
    const a = posMap.get(b.parent);
    const c = posMap.get(b.id);
    if (a && c) linePts.push(a, c);
  }
  if (linePts.length > 0) {
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    const lines = new THREE.LineSegments(lineGeo, boneLineMat);
    lines.renderOrder = 999;
    skeletonGroup.add(lines);
  }
}

// ── Scene Build & UI Refresh ────────────────────────────────────────────────
function disposeMaterial(material: THREE.Material | THREE.Material[]): void {
  for (const item of Array.isArray(material) ? material : [material]) item.dispose();
}
function clearScene(): void {
  handles.forEach((mesh) => {
    mesh.geometry.dispose();
    disposeMaterial(mesh.material);
  });
  handles.clear();
  boneGroups.clear();
  root.clear();
}

function updateQa(): void {
  lastQa = runRigQa(model, clips);
  const pill = document.querySelector<HTMLButtonElement>('#qa-btn');
  if (pill) {
    pill.classList.toggle('qa-ok', lastQa.ok);
    pill.classList.toggle('qa-warn', !lastQa.ok);
    pill.textContent = lastQa.ok
      ? `✓ QA ${lastQa.score}/100 (${lastQa.stats.animatedBones}/${lastQa.stats.bones}b)`
      : `⚠ QA ${lastQa.score}/100 (${lastQa.errors.length + lastQa.warnings.length})`;
  }
  const panel = document.querySelector('#qa-panel');
  if (!panel) return;
  const { stats } = lastQa;
  panel.innerHTML = `
    <h3>
      <span>Kiểm tra Rig & Animation · ${lastQa.score}/100</span>
      <span style="color:${lastQa.ok ? 'var(--green)' : '#ffca63'}">${lastQa.ok ? 'PASS' : 'CẦN XEM'}</span>
    </h3>
    <div class="qa-metrics">
      <div class="qa-metric"><b>${stats.bones}</b><span>Bones</span></div>
      <div class="qa-metric"><b>${stats.farParts}/${stats.baseParts}/${stats.fullParts}</b><span>Far / Base / Full</span></div>
      <div class="qa-metric"><b>${stats.animatedBones}/${stats.bones}</b><span>Active Bones</span></div>
    </div>
    <div class="qa-metrics">
      <div class="qa-metric"><b>${stats.clipCount}</b><span>Clips</span></div>
      <div class="qa-metric"><b>${stats.seamIssues}/${stats.coplanarPairs}</b><span>Seam / Z-Fight</span></div>
      <div class="qa-metric"><b>${stats.detachedParts.length}</b><span>Detached</span></div>
    </div>
    ${lastQa.errors.length ? `<ul class="qa-list err">${lastQa.errors.map((e) => `<li>${e}</li>`).join('')}</ul>` : ''}
    ${lastQa.warnings.length ? `<ul class="qa-list">${lastQa.warnings.map((w) => `<li>${w}</li>`).join('')}</ul>` : ''}
    ${lastQa.ok ? `<div style="color:var(--green);font-size:11px;margin-top:4px">Tất cả kiểm tra đạt chuẩn — 0 lỗi NaN, 0 bone tĩnh, 0 lệch seam loop, 0 z-fighting, 0 block tách rời!</div>` : ''}
  `;
}

function refreshInspector(): void {
  const isPart = selectedKind === 'part';
  const item = isPart ? model.parts.find((p) => p.id === selected) : model.bones.find((b) => b.id === selected);
  const titleEl = document.querySelector('#inspector-title');
  if (titleEl) titleEl.textContent = item ? `${isPart ? 'Part' : 'Bone'} · ${selected}` : 'Inspector';

  const propWrap = document.querySelector<HTMLElement>('#part-props');
  if (propWrap) propWrap.hidden = !isPart || !item;

  if (item) {
    const v = isPart ? (item as Part).translation : (item as Bone).pivot;
    setField('tx', v[0]); setField('ty', v[1]); setField('tz', v[2]);
    const rot = isPart ? (item as Part).rotation : (item as Bone).rotation;
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion(...readQuat(rot)));
    setField('rx', THREE.MathUtils.radToDeg(e.x));
    setField('ry', THREE.MathUtils.radToDeg(e.y));
    setField('rz', THREE.MathUtils.radToDeg(e.z));
    const sc = isPart ? (item as Part).scale : (item as Bone).scale ?? [1, 1, 1];
    setField('sx', sc[0]); setField('sy', sc[1]); setField('sz', sc[2]);

    if (isPart) {
      const p = item as Part;
      const matSel = document.querySelector<HTMLSelectElement>('#mat-select');
      const lodSel = document.querySelector<HTMLSelectElement>('#lod-select');
      const boneSel = document.querySelector<HTMLSelectElement>('#bone-select');
      if (matSel) {
        const val = p.blockState ?? 'minecraft:stone';
        if (![...matSel.options].some((o) => o.value === val)) {
          const opt = document.createElement('option');
          opt.value = val;
          opt.textContent = val.replace('minecraft:', '');
          matSel.appendChild(opt);
        }
        matSel.value = val;
      }
      if (lodSel) lodSel.value = p.far ? 'far' : (p.lodGroup || 'base');
      if (boneSel) {
        boneSel.innerHTML = model.bones.map((b) => `<option value="${b.id}">${b.id}</option>`).join('');
        boneSel.value = p.bone;
      }
    }
  }

  document.querySelectorAll<HTMLElement>('[data-kind]').forEach((el) => {
    el.classList.toggle('active', el.dataset.kind === selectedKind && el.dataset.id === selected);
  });
}

function renderTree(): void {
  const el = document.querySelector('#tree');
  if (!el) return;
  const q = treeQuery.trim().toLowerCase();
  const html = model.bones
    .map((b) => {
      const childParts = model.parts.filter((p) => p.bone === b.id);
      const boneMatch = !q || b.id.toLowerCase().includes(q);
      const filteredParts = q && !boneMatch ? childParts.filter((p) => p.id.toLowerCase().includes(q) || (p.blockState ?? '').toLowerCase().includes(q)) : childParts;
      if (q && !boneMatch && filteredParts.length === 0) return '';
      return `<div class="tree-group">
        <button class="tree-item bone-row" data-kind="bone" data-id="${b.id}"><span>◇</span>${b.id}<small>${b.parent ?? 'root'}</small></button>
        ${filteredParts.map((p) => `<button class="tree-item part-row" data-kind="part" data-id="${p.id}"><span>▣</span>${p.id}<small>${p.lodGroup}</small></button>`).join('')}
      </div>`;
    })
    .join('');

  el.innerHTML = html || '<p class="muted" style="margin:6px">Không tìm thấy bone/part phù hợp.</p>';
  el.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach((btn) =>
    btn.addEventListener('click', () => select(btn.dataset.id!, btn.dataset.kind as 'part' | 'bone'))
  );

  const baseCount = model.parts.filter((p) => (p.lodGroup || 'base') === 'base').length;
  const statsEl = document.querySelector('#stats');
  if (statsEl) statsEl.textContent = `${model.bones.length}b · ${baseCount}/${model.parts.length}p`;
  renderPalettePanel();
  refreshInspector();
}

function renderPalettePanel(): void {
  const wrap = document.querySelector('#palette-list');
  if (!wrap) return;
  const counts = new Map<string, number>();
  for (const p of model.parts) {
    if (p.type !== 'block') continue;
    const mat = p.blockState ?? 'minecraft:stone';
    counts.set(mat, (counts.get(mat) ?? 0) + 1);
  }
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  wrap.innerHTML = entries
    .map(([mat, cnt]) => {
      const hex = blockHexColor(mat);
      const opts = BLOCK_PALETTE.includes(mat) ? BLOCK_PALETTE : [mat, ...BLOCK_PALETTE];
      return `<div class="palette-row">
        <span class="swatch" style="background:${hex}" title="${mat}"></span>
        <select data-swap-from="${mat}">${opts.map((o) => `<option value="${o}" ${o === mat ? 'selected' : ''}>${o.replace('minecraft:', '')}</option>`).join('')}</select>
        <span class="cnt">×${cnt}</span>
      </div>`;
    })
    .join('');
  wrap.querySelectorAll<HTMLSelectElement>('[data-swap-from]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const from = sel.dataset.swapFrom!;
      const to = sel.value;
      if (from === to) return;
      pushUndo();
      let swapped = 0;
      for (const p of model.parts) {
        if ((p.blockState ?? 'minecraft:stone') === from) {
          p.blockState = to;
          swapped++;
        }
      }
      renderModel();
      setStatus(`Đã đổi ${swapped} block: ${from.replace('minecraft:', '')} → ${to.replace('minecraft:', '')}`);
    });
  });
}

function renderModel(): void {
  transform.detach();
  clearScene();
  for (const b of model.bones) {
    const group = new THREE.Group();
    group.name = `bone:${b.id}`;
    group.position.set(...b.pivot);
    group.quaternion.set(...readQuat(b.rotation));
    group.scale.set(...(b.scale ?? [1, 1, 1]));
    boneGroups.set(b.id, group);
    const parent = b.parent ? boneGroups.get(b.parent) : root;
    (parent ?? root).add(group);
  }
  for (const p of model.parts) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), blockMaterials(p.blockState));
    if (p.type === 'block' && p.origin === 'corner') mesh.geometry.translate(0.5, 0.5, 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(...p.translation);
    mesh.quaternion.set(...p.rotation);
    mesh.scale.set(...p.scale);
    const isVisibleForLod = (lodGroup: string, isFar: boolean): boolean => {
      if (lodMode === 'full') return true;
      if (lodMode === 'base') return lodGroup === 'base';
      const hasAnyFar = model.parts.some((x) => x.far === true);
      return hasAnyFar ? isFar : lodGroup === 'base';
    };
    mesh.visible = isVisibleForLod(p.lodGroup || 'base', p.far === true);
    mesh.userData = { id: p.id, kind: 'part', lodGroup: p.lodGroup || 'base', far: p.far === true };
    (boneGroups.get(p.bone) ?? root).add(mesh);
    handles.set(p.id, mesh);
  }
  const obj = selectedObject();
  if (obj) transform.attach(obj);
  transform.setMode(transformMode);
  renderTree();
  applyAnimation(currentTime);
  updateClipUi();
  updateSkeletonOverlay();
  updateQa();
}

function applyLodVisibility(): void {
  const hasAnyFar = model.parts.some((x) => x.far === true);
  handles.forEach((mesh) => {
    if (lodMode === 'full') mesh.visible = true;
    else if (lodMode === 'base') mesh.visible = mesh.userData.lodGroup === 'base';
    else mesh.visible = hasAnyFar ? Boolean(mesh.userData.far) : mesh.userData.lodGroup === 'base';
  });
  const btn = document.querySelector<HTMLButtonElement>('#lod-btn');
  if (btn) {
    btn.textContent = `LOD: ${lodMode.toUpperCase()}`;
    btn.classList.toggle('active', lodMode !== 'full');
  }
}

function select(id: string, kind: 'part' | 'bone' = 'part'): void {
  selected = id;
  selectedKind = kind;
  const object = selectedObject();
  if (object) transform.attach(object);
  else transform.detach();
  refreshInspector();
  updateSkeletonOverlay();
  updateKeyMarkers();
}

function updateSelectionFromObject(): void {
  const object = selectedObject();
  if (!object) return;
  if (selectedKind === 'part') {
    const p = model.parts.find((x) => x.id === selected);
    if (!p) return;
    p.translation = [object.position.x, object.position.y, object.position.z];
    p.rotation = [object.quaternion.x, object.quaternion.y, object.quaternion.z, object.quaternion.w];
    p.scale = [object.scale.x, object.scale.y, object.scale.z];
  } else {
    const b = model.bones.find((x) => x.id === selected);
    if (!b) return;
    b.pivot = [object.position.x, object.position.y, object.position.z];
    b.rotation = [object.quaternion.x, object.quaternion.y, object.quaternion.z, object.quaternion.w];
    b.scale = [object.scale.x, object.scale.y, object.scale.z];
  }
  refreshInspector();
  updateSkeletonOverlay();
  setStatus(`Đã cập nhật ${selected}`);
}

function applyInspectorTransform(): void {
  const item = selectedKind === 'part' ? model.parts.find((p) => p.id === selected) : model.bones.find((b) => b.id === selected);
  if (!item) return;
  pushUndo();
  const n = (id: string) => Number((document.querySelector(`#${id}`) as HTMLInputElement).value) || 0;
  const e = new THREE.Euler(THREE.MathUtils.degToRad(n('rx')), THREE.MathUtils.degToRad(n('ry')), THREE.MathUtils.degToRad(n('rz')));
  const q = new THREE.Quaternion().setFromEuler(e);
  if (selectedKind === 'part') {
    const p = item as Part;
    p.translation = [n('tx'), n('ty'), n('tz')];
    p.rotation = [q.x, q.y, q.z, q.w];
    p.scale = [n('sx'), n('sy'), n('sz')];
  } else {
    const b = item as Bone;
    b.pivot = [n('tx'), n('ty'), n('tz')];
    b.rotation = [q.x, q.y, q.z, q.w];
    b.scale = [n('sx'), n('sy'), n('sz')];
  }
  renderModel();
  select(selected, selectedKind);
  setStatus(`Đã áp dụng transform cho ${selected}`);
}

function applyPartProps(): void {
  if (selectedKind !== 'part') return;
  const p = model.parts.find((x) => x.id === selected);
  if (!p) return;
  pushUndo();
  const matSel = document.querySelector<HTMLSelectElement>('#mat-select');
  const lodSel = document.querySelector<HTMLSelectElement>('#lod-select');
  const boneSel = document.querySelector<HTMLSelectElement>('#bone-select');
  if (matSel) p.blockState = matSel.value;
  if (lodSel) {
    if (lodSel.value === 'far') {
      p.lodGroup = 'base';
      p.far = true;
    } else {
      p.lodGroup = lodSel.value;
      delete p.far;
    }
  }
  if (boneSel) p.bone = boneSel.value;
  renderModel();
  select(p.id, 'part');
  setStatus(`Đã cập nhật thuộc tính ${p.id}`);
}

function uniqueId(base: string, existing: Set<string>): string {
  let n = 1;
  while (existing.has(`${base}_${n}`)) n++;
  return `${base}_${n}`;
}

function addPart(): void {
  pushUndo();
  const boneId = selectedKind === 'bone' ? selected : model.parts.find((p) => p.id === selected)?.bone ?? model.bones[0]?.id ?? 'root';
  const id = uniqueId('part', new Set(model.parts.map((p) => p.id)));
  model.parts.push(
    asPart({
      id,
      bone: boneId,
      type: 'block',
      blockState: 'minecraft:emerald_block',
      translation: [0, 0.25, 0],
      scale: [0.3, 0.3, 0.3],
      lodGroup: 'base',
    })
  );
  renderModel();
  select(id, 'part');
  setStatus(`Đã thêm ${id} vào ${boneId}`);
}

function addChildBone(): void {
  pushUndo();
  const parentId = selectedKind === 'bone' ? selected : model.parts.find((p) => p.id === selected)?.bone ?? model.bones[0]?.id ?? 'root';
  const id = uniqueId('bone', new Set(model.bones.map((b) => b.id)));
  model.bones.push(asBone({ id, parent: parentId, pivot: [0, 0.2, 0], rotation: cloneQuat(identity), scale: [1, 1, 1] }));
  renderModel();
  select(id, 'bone');
  setStatus(`Đã thêm bone con ${id} → ${parentId}`);
}

function duplicateSelected(): void {
  if (selectedKind !== 'part') {
    setStatus('Chọn 1 part để nhân bản');
    return;
  }
  const src = model.parts.find((p) => p.id === selected);
  if (!src) return;
  pushUndo();
  const id = uniqueId(src.id.replace(/_\d+$/, ''), new Set(model.parts.map((p) => p.id)));
  const copy = deepClone(src);
  copy.id = id;
  copy.translation = [copy.translation[0] + 0.12, copy.translation[1], copy.translation[2]];
  model.parts.push(copy);
  renderModel();
  select(id, 'part');
  setStatus(`Đã nhân bản ${src.id} → ${id}`);
}

function deleteSelected(): void {
  if (!selected) return;
  if (selectedKind === 'part') {
    const idx = model.parts.findIndex((p) => p.id === selected);
    if (idx < 0) return;
    pushUndo();
    const removed = model.parts.splice(idx, 1)[0];
    selected = '';
    renderModel();
    setStatus(`Đã xóa part ${removed.id}`);
  } else {
    if (model.bones.length <= 1) {
      setStatus('Không thể xóa bone cuối cùng');
      return;
    }
    const hasChild = model.bones.some((b) => b.parent === selected) || model.parts.some((p) => p.bone === selected);
    if (hasChild) {
      setStatus(`Hãy di chuyển hoặc xóa bone/part con của "${selected}" trước`);
      return;
    }
    pushUndo();
    model.bones = model.bones.filter((b) => b.id !== selected);
    selected = '';
    renderModel();
    setStatus('Đã xóa bone');
  }
}

// ── Animation & Smooth Clip Crossfading (Monotone Hermite + Quintic Blend) ──
function easeRatio(u: number, mode?: Track['interpolation']): number {
  if (mode === 'STEP') return 0;
  if (mode === 'SMOOTHSTEP' || mode === 'CATMULLROM') return u * u * (3 - 2 * u);
  if (mode === 'EASE_IN_OUT') return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  return u;
}
function hermite1d(y0: number, y1: number, y2: number, y3: number, dt0: number, dt: number, dt2: number, u: number): number {
  const dPrev = (y1 - y0) / Math.max(dt0, 1e-6);
  const dCurr = (y2 - y1) / Math.max(dt, 1e-6);
  const dNext = (y3 - y2) / Math.max(dt2, 1e-6);
  const m1 = dPrev * dCurr <= 0 ? 0 : 2 / (1 / dPrev + 1 / dCurr);
  const m2 = dCurr * dNext <= 0 ? 0 : 2 / (1 / dCurr + 1 / dNext);
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y1 + (u3 - 2 * u2 + u) * dt * m1 + (-2 * u3 + 3 * u2) * y2 + (u3 - u2) * dt * m2;
}
function quatAt(track: Track, time: number): Quat {
  const keys = track.keys;
  if (!keys.length) return cloneQuat(identity);
  if (time <= keys[0].t) return readQuat(keys[0].value);
  if (time >= keys[keys.length - 1].t) return readQuat(keys[keys.length - 1].value);
  let i = 1;
  while (i < keys.length && keys[i].t < time) i++;
  const a = keys[i - 1], b = keys[i];
  if (track.interpolation === 'STEP') return readQuat(a.value);
  const t = easeRatio((time - a.t) / Math.max(b.t - a.t, 1e-6), track.interpolation);
  const qa = new THREE.Quaternion(...readQuat(a.value));
  const qb = new THREE.Quaternion(...readQuat(b.value));
  return qa.slerp(qb, t).toArray() as Quat;
}
function vecAt(track: Track, time: number, base: Vec3, loop: boolean): Vec3 {
  const keys = track.keys;
  const n = keys.length;
  if (!n) return base;
  if (time <= keys[0].t) return readVec(keys[0].value, base);
  if (time >= keys[n - 1].t) return readVec(keys[n - 1].value, base);
  let i = 1;
  while (i < n && keys[i].t < time) i++;
  const idx = i - 1;
  const a = keys[idx], b = keys[idx + 1];
  if (track.interpolation === 'STEP') return readVec(a.value, base);
  const dt = Math.max(b.t - a.t, 1e-6);
  const u = Math.max(0, Math.min(1, (time - a.t) / dt));
  const av = readVec(a.value, base), bv = readVec(b.value, base);
  if (track.interpolation === 'CATMULLROM' && n >= 3) {
    const i0 = idx > 0 ? idx - 1 : (loop ? n - 2 : 0);
    const i3 = idx + 2 < n ? idx + 2 : (loop ? 1 : n - 1);
    const p0 = readVec(keys[i0].value, base), p3 = readVec(keys[i3].value, base);
    const dt0 = idx > 0 ? Math.max(keys[idx].t - keys[idx - 1].t, 1e-6) : dt;
    const dt2 = idx + 2 < n ? Math.max(keys[idx + 2].t - keys[idx + 1].t, 1e-6) : dt;
    return [
      hermite1d(p0[0], av[0], bv[0], p3[0], dt0, dt, dt2, u),
      hermite1d(p0[1], av[1], bv[1], p3[1], dt0, dt, dt2, u),
      hermite1d(p0[2], av[2], bv[2], p3[2], dt0, dt, dt2, u),
    ];
  }
  const t = easeRatio(u, track.interpolation);
  return [av[0] + (bv[0] - av[0]) * t, av[1] + (bv[1] - av[1]) * t, av[2] + (bv[2] - av[2]) * t];
}

function sampleClip(clip: Clip | undefined, time: number): Map<string, { pos: Vec3; rot: Quat; scale: Vec3 }> {
  const pose = new Map<string, { pos: Vec3; rot: Quat; scale: Vec3 }>();
  for (const b of model.bones) {
    pose.set(b.id, { pos: [...b.pivot], rot: readQuat(b.rotation), scale: [...(b.scale ?? [1, 1, 1])] });
  }
  if (!clip) return pose;
  for (const tr of clip.tracks) {
    const entry = pose.get(tr.bone);
    const b = model.bones.find((x) => x.id === tr.bone);
    if (!entry || !b) continue;
    if (tr.channel === 'ROTATION') entry.rot = quatAt(tr, time);
    if (tr.channel === 'TRANSLATION') entry.pos = vecAt(tr, time, b.pivot, clip.loop);
    if (tr.channel === 'SCALE') entry.scale = vecAt(tr, time, b.scale ?? [1, 1, 1], clip.loop);
  }
  return pose;
}

function applyAnimation(time: number): void {
  const curClip = clips[activeClipId];
  const poseB = sampleClip(curClip, time);
  const blending = prevClipId && clips[prevClipId] && clipBlend < 0.999;
  const poseA = blending ? sampleClip(clips[prevClipId], prevClipTime) : null;
  const u = clipBlend * clipBlend * clipBlend * (clipBlend * (6 * clipBlend - 15) + 10);

  for (const b of model.bones) {
    const g = boneGroups.get(b.id);
    const target = poseB.get(b.id);
    if (!g || !target) continue;
    if (poseA) {
      const from = poseA.get(b.id)!;
      const qa = new THREE.Quaternion(...from.rot);
      const qb = new THREE.Quaternion(...target.rot);
      qa.slerp(qb, u);
      g.position.set(
        from.pos[0] + (target.pos[0] - from.pos[0]) * u,
        from.pos[1] + (target.pos[1] - from.pos[1]) * u,
        from.pos[2] + (target.pos[2] - from.pos[2]) * u
      );
      g.quaternion.copy(qa);
      g.scale.set(
        from.scale[0] + (target.scale[0] - from.scale[0]) * u,
        from.scale[1] + (target.scale[1] - from.scale[1]) * u,
        from.scale[2] + (target.scale[2] - from.scale[2]) * u
      );
    } else {
      g.position.set(...target.pos);
      g.quaternion.set(...target.rot);
      g.scale.set(...target.scale);
    }
  }
  if (selectedObject() && !transform.dragging) transform.attach(selectedObject()!);
  refreshInspector();
  updateSkeletonOverlay();
}

function updateKeyMarkers(): void {
  const wrap = document.querySelector('#key-markers');
  if (!wrap) return;
  const clip = clips[activeClipId];
  if (!clip || clip.durationSeconds <= 0) {
    wrap.innerHTML = '';
    return;
  }
  const boneId = selectedKind === 'bone' ? selected : model.parts.find((p) => p.id === selected)?.bone ?? 'root';
  const tr = clip.tracks.find((t) => t.bone === boneId && t.channel === keyChannel);
  wrap.innerHTML = (tr?.keys ?? [])
    .map((k) => `<span class="key-dot" style="left:${Math.max(0, Math.min(100, (k.t / clip.durationSeconds) * 100))}%"></span>`)
    .join('');
}

function updateClipUi(): void {
  const selectEl = document.querySelector<HTMLSelectElement>('#clip-select');
  const ids = [...new Set([...model.animations, ...Object.keys(clips)])];
  if (selectEl) {
    selectEl.innerHTML = ids
      .map((id) => `<option value="${id}" ${id === activeClipId ? 'selected' : ''}>${id.split(':').pop()}${clips[id] ? '' : ' (ref)'}</option>`)
      .join('');
    selectEl.value = activeClipId;
  }
  const clip = clips[activeClipId];
  const range = document.querySelector<HTMLInputElement>('#timeline-range');
  if (range) {
    range.max = String(Math.round((clip?.durationSeconds ?? 2) * 1000));
    range.value = String(Math.round(currentTime * 1000));
  }
  const loopEl = document.querySelector<HTMLInputElement>('#loop-toggle');
  if (loopEl && clip) loopEl.checked = clip.loop;
  document.querySelector('#timecode')!.textContent = `${currentTime.toFixed(2)}s / ${(clip?.durationSeconds ?? 0).toFixed(2)}s`;
  document.querySelector('#play')!.textContent = playing ? '❚❚' : '▶';
  updateKeyMarkers();
}

function addKeyframe(): void {
  pushUndo();
  const boneId = selectedKind === 'bone' ? selected : model.parts.find((p) => p.id === selected)?.bone ?? 'root';
  const clip = clips[activeClipId] ?? (clips[activeClipId] = { schemaVersion: 1, id: activeClipId, durationSeconds: 2, loop: true, tracks: [], events: [] });
  let track = clip.tracks.find((t) => t.bone === boneId && t.channel === keyChannel);
  if (!track) {
    track = { bone: boneId, channel: keyChannel, keys: [] };
    clip.tracks.push(track);
  }
  const g = boneGroups.get(boneId);
  if (!g) return;
  track.keys = track.keys.filter((k) => Math.abs(k.t - currentTime) > 0.01);
  const value: Vec3 | Quat =
    keyChannel === 'ROTATION'
      ? [g.quaternion.x, g.quaternion.y, g.quaternion.z, g.quaternion.w]
      : keyChannel === 'TRANSLATION'
        ? [g.position.x, g.position.y, g.position.z]
        : [g.scale.x, g.scale.y, g.scale.z];
  track.keys.push({ t: currentTime, value });
  track.keys.sort((a, b) => a.t - b.t);
  updateClipUi();
  updateQa();
  setStatus(`Đã thêm ${keyChannel} keyframe cho ${boneId} tại ${currentTime.toFixed(2)}s`);
}

function removeKeyframe(): void {
  const clip = clips[activeClipId];
  if (!clip) return;
  const boneId = selectedKind === 'bone' ? selected : model.parts.find((p) => p.id === selected)?.bone ?? 'root';
  const track = clip.tracks.find((t) => t.bone === boneId && t.channel === keyChannel);
  if (!track) return;
  const before = track.keys.length;
  const next = track.keys.filter((k) => Math.abs(k.t - currentTime) > 0.05);
  if (next.length === before) {
    setStatus('Không có keyframe sát vị trí thời gian hiện tại');
    return;
  }
  pushUndo();
  track.keys = next;
  updateClipUi();
  updateQa();
  setStatus(`Đã xóa ${before - next.length} keyframe của ${boneId}`);
}

// ── Archive IO & Library ────────────────────────────────────────────────────
function buildLdpetBytes(): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const animationIds = [...new Set([...model.animations, ...Object.keys(clips)])];
  const entries: Record<string, Uint8Array> = {
    'manifest.json': encoder.encode(JSON.stringify({ formatVersion: 1, modelId: model.id, modelPath: 'model.json' }, null, 2) + '\n'),
    'model.json': encoder.encode(JSON.stringify({ ...model, animations: animationIds }, null, 2) + '\n'),
  };
  for (const clip of Object.values(clips)) {
    const fileName = clip.id.includes(':') ? clip.id.split(':')[1] : clip.id;
    entries[`animations/${fileName.replace(/[^A-Za-z0-9_-]+/g, '_')}.json`] = encoder.encode(JSON.stringify(clip, null, 2) + '\n');
  }
  const zipped = zipSync(entries, { level: 6 });
  const copy = new Uint8Array(new ArrayBuffer(zipped.byteLength));
  copy.set(zipped);
  return copy;
}

function exportLdpet(): void {
  const bytes = buildLdpetBytes();
  const blob = new Blob([bytes], { type: 'application/zip' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const name = activeArchiveFile || `${model.id.replace(/^[^:]+:/, '').replace(/[^A-Za-z0-9_-]+/g, '_')}.ldpet`;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 0);
  setStatus(`Đã export ${name} (${(bytes.length / 1024).toFixed(1)} KB)`);
}

async function saveToDisk(): Promise<void> {
  const fileName = activeArchiveFile || `${model.id.replace(/^[^:]+:/, '').replace(/[^A-Za-z0-9_-]+/g, '_')}.ldpet`;
  const bytes = buildLdpetBytes();
  try {
    const resp = await fetch(`/api/save-archive?file=${encodeURIComponent(fileName)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/zip' },
      body: bytes,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    setStatus(`Đã lưu trực tiếp vào assets/archives/${fileName} (${(bytes.length / 1024).toFixed(1)} KB)`);
    void refreshLibrary();
  } catch {
    exportLdpet();
  }
}

function orderBones(input: Bone[]): Bone[] {
  const byId = new Map(input.map((b) => [b.id, b]));
  if (byId.size !== input.length) throw new Error('Trùng ID xương');
  const ordered = new Map<string, Bone>();
  for (const b of input) {
    const chain = new Set<Bone>();
    let current: Bone | undefined = b;
    while (current && !ordered.has(current.id)) {
      if (chain.has(current)) throw new Error('Chu trình xương tại ' + current.id);
      chain.add(current);
      if (!current.parent) break;
      if (!byId.has(current.parent)) throw new Error('Thiếu xương cha ' + current.parent);
      current = byId.get(current.parent);
    }
    for (const bone of [...chain].reverse()) ordered.set(bone.id, bone);
  }
  return [...ordered.values()];
}

async function importLdpet(file: File): Promise<void> {
  try {
    const data = unzipSync(new Uint8Array(await file.arrayBuffer()));
    const decoder = new TextDecoder();
    const parsed = JSON.parse(decoder.decode(data['model.json'])) as Partial<Model>;
    if (!parsed.id || !Array.isArray(parsed.bones) || !Array.isArray(parsed.parts)) {
      throw new Error('model.json thiếu id, bones hoặc parts');
    }
    model = {
      schemaVersion: 1,
      id: String(parsed.id),
      displayName: String(parsed.displayName ?? parsed.id),
      units: 'block',
      basis: 'engine_y_up_z_forward',
      bones: orderBones(parsed.bones.map(asBone)),
      parts: parsed.parts.map(asPart),
      animations: Array.isArray(parsed.animations) ? parsed.animations.map(String) : [],
    };
    clips = {};
    for (const [entryName, bytes] of Object.entries(data)) {
      if (!entryName.startsWith('animations/')) continue;
      try {
        const clip = JSON.parse(decoder.decode(bytes)) as Clip;
        if (clip.id && Array.isArray(clip.tracks) && typeof clip.durationSeconds === 'number') {
          clips[clip.id] = { ...clip, events: clip.events ?? [] };
        }
      } catch {
        /* skip non-clip JSON */
      }
    }
    activeArchiveFile = file.name.endsWith('.ldpet') ? file.name : '';
    activeClipId = model.animations.find((id) => clips[id]) ?? Object.keys(clips)[0] ?? '';
    prevClipId = '';
    clipBlend = 1;
    selected = '';
    playing = false;
    currentTime = 0;
    undoStack.length = 0;
    redoStack.length = 0;
    updateUndoButtons();
    renderModel();
    cameraPreset('iso');
    setStatus(`Đã mở ${file.name} · ${model.bones.length} bones · ${model.parts.length} parts`);
  } catch (error) {
    setStatus(`Không thể mở asset: ${error instanceof Error ? error.message : 'dữ liệu không hợp lệ'}`);
  }
}

async function loadArchiveByFile(file: string): Promise<boolean> {
  const resp = await fetch(`/archives/${encodeURIComponent(file)}`);
  if (!resp.ok) return false;
  const buf = await resp.arrayBuffer();
  await importLdpet(new File([buf], file, { type: 'application/zip' }));
  const libSel = document.querySelector<HTMLSelectElement>('#library-select');
  if (libSel) libSel.value = file;
  return true;
}

async function refreshLibrary(): Promise<ArchiveMeta[]> {
  try {
    const resp = await fetch('/archives/index.json');
    if (!resp.ok) return [];
    const list = (await resp.json()) as ArchiveMeta[];
    const sel = document.querySelector<HTMLSelectElement>('#library-select');
    if (sel) {
      sel.innerHTML = list
        .map((it) => `<option value="${it.file}">${it.name} (${(it.sizeBytes / 1024).toFixed(1)} KB)</option>`)
        .join('');
      if (activeArchiveFile && list.some((it) => it.file === activeArchiveFile)) sel.value = activeArchiveFile;
    }
    return list;
  } catch {
    return [];
  }
}

// ── Camera & Capture ────────────────────────────────────────────────────────
function cameraPreset(name: string): void {
  const presets: Record<string, Vec3> = {
    front: [0, 0, 1],
    rear: [0, 0, -1],
    side: [1, 0, 0],
    top: [0, 1, 0.0001],
    bottom: [0.0001, -1, 0],
    iso: [1, 0.31, 0.72],
  };
  const direction = new THREE.Vector3(...(presets[name] ?? presets.iso)).normalize();
  if (!handles.size) return;
  camera.zoom = name === 'iso' ? 2.65 : 3.9;
  camera.updateProjectionMatrix();
  camera.position.copy(direction);
  camera.lookAt(0, 0, 0);
  root.updateMatrixWorld(true);

  const view = new THREE.Matrix4().makeRotationFromQuaternion(camera.quaternion.clone().invert());
  const ranges = new THREE.Box3();
  const slopeY = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2)) * 0.83;
  const slopeX = slopeY * camera.aspect;
  for (const mesh of handles.values()) {
    mesh.geometry.computeBoundingBox();
    const bounds = mesh.geometry.boundingBox!.clone().applyMatrix4(view.clone().multiply(mesh.matrixWorld));
    const { min, max } = bounds;
    ranges.min.min(new THREE.Vector3(min.x - slopeX * max.z, min.y - slopeY * max.z, min.z));
    ranges.max.max(new THREE.Vector3(max.x + slopeX * max.z, max.y + slopeY * max.z, max.z));
  }
  const size = ranges.max.clone().sub(ranges.min);
  const midZ = (ranges.min.z + ranges.max.z) / 2;
  const distance = Math.max(size.z / 2 + 0.05, Math.max(size.x / slopeX, size.y / slopeY) / 2 - midZ);
  controls.target.lerpVectors(ranges.min, ranges.max, 0.5).applyQuaternion(camera.quaternion);
  camera.far = Math.max(200, distance + size.z);
  camera.updateProjectionMatrix();
  camera.position.copy(controls.target).addScaledVector(direction, distance);
  controls.update();
  grid.visible = showGrid && camera.position.y > grid.position.y;
}

function captureViewport(): void {
  renderer.render(scene, camera);
  renderer.domElement.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${model.id.replace(/[^A-Za-z0-9_-]+/g, '_')}-preview.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 0);
    setStatus('Đã chụp PNG viewport Three.js');
  }, 'image/png');
}

function captureProofSheet4(): void {
  const prevPos = camera.position.clone();
  const prevTarget = controls.target.clone();
  const prevZoom = camera.zoom;
  const angles: { key: string; label: string }[] = [
    { key: 'iso', label: 'ISO' },
    { key: 'front', label: 'FRONT' },
    { key: 'side', label: 'SIDE' },
    { key: 'top', label: 'TOP' },
  ];
  const cellW = 800, cellH = 500;
  const out = document.createElement('canvas');
  out.width = cellW * 2;
  out.height = cellH * 2;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#090e16';
  ctx.fillRect(0, 0, out.width, out.height);
  angles.forEach((ang, idx) => {
    cameraPreset(ang.key);
    renderer.render(scene, camera);
    const x = (idx % 2) * cellW;
    const y = Math.floor(idx / 2) * cellH;
    ctx.drawImage(renderer.domElement, x, y, cellW, cellH);
    ctx.fillStyle = 'rgba(10,16,26,0.75)';
    ctx.fillRect(x + 14, y + 14, 96, 28);
    ctx.fillStyle = '#9aefff';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(ang.label, x + 26, y + 33);
  });
  camera.position.copy(prevPos);
  controls.target.copy(prevTarget);
  camera.zoom = prevZoom;
  camera.updateProjectionMatrix();
  controls.update();
  out.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${model.id.replace(/[^A-Za-z0-9_-]+/g, '_')}-4angle.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 0);
    setStatus('Đã xuất bảng 4 góc (1600×1000 PNG)');
  }, 'image/png');
}

// ── UI Markup ───────────────────────────────────────────────────────────────
const paletteOptions = BLOCK_PALETTE.map((s) => `<option value="${s}">${s.replace('minecraft:', '')}</option>`).join('');
const genPaletteOptions = Object.entries(GENERATOR_PALETTES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');

document.querySelector('#app')!.innerHTML = `
<main>
  <header class="topbar">
    <div class="brand">
      <span class="eyebrow">IS7 DISPLAY ENGINE · ASSET LAB V2</span>
      <h1>LDPet Studio</h1>
      <p>Thiết kế, kiểm tra OBB/Loop & preview animation .ldpet chuẩn Minecraft 1.21.11.</p>
    </div>
    <div class="actions">
      <button id="undo" class="icon-btn" title="Undo (Ctrl+Z)" disabled>↶</button>
      <button id="redo" class="icon-btn" title="Redo (Ctrl+Y)" disabled>↷</button>
      <button id="import">Mở file</button>
      <button id="save">Lưu disk</button>
      <button id="export" class="primary">⇩ Export .ldpet</button>
      <input id="file-input" type="file" accept=".ldpet,.zip" hidden>
    </div>
  </header>

  <section class="layout">
    <aside class="sidebar">
      <div class="section-box">
        <div class="panel-head"><strong>Thư viện .ldpet</strong><span>Local</span></div>
        <div class="library-row">
          <select id="library-select" aria-label="Chọn model .ldpet"></select>
          <button id="library-refresh" class="icon-btn sm" title="Làm mới danh sách">↻</button>
        </div>
      </div>

      <div class="section-box">
        <div class="panel-head"><strong>Parametric Generator</strong><span>V2 SDK</span></div>
        <div class="prop-two">
          <select id="gen-archetype" aria-label="Chọn archetype">
            <option value="noble_beast">Astral Kirin</option>
            <option value="winged_raptor">Obsidian Wyvern</option>
            <option value="quadruped_fox">Spirit Fox</option>
          </select>
          <select id="gen-palette" aria-label="Chọn bảng màu">${genPaletteOptions}</select>
        </div>
        <button id="gen-run" class="wide sm primary">✦ Tạo model chuẩn 3-LOD</button>
      </div>

      <div class="section-box tree-box">
        <div class="panel-head"><strong>Hierarchy</strong><span id="stats">0b · 0/0p</span></div>
        <input id="tree-search" class="search-input" type="search" placeholder="Tìm bone, part, material..." />
        <div id="tree" class="tree"></div>
        <div class="tree-actions">
          <button id="add-part" class="sm">＋ Part</button>
          <button id="add-bone" class="sm">＋ Bone</button>
          <button id="dup-sel" class="sm">⧉ Copy</button>
        </div>
      </div>

      <div class="section-box">
        <div class="panel-head">
          <strong id="inspector-title">Inspector</strong>
          <button id="del-sel" class="danger sm" title="Xóa mục đang chọn (Delete)">Xóa</button>
        </div>
        <div id="part-props" class="prop-grid" hidden>
          <div class="prop-row"><label>MATERIAL<select id="mat-select">${paletteOptions}</select></label></div>
          <div class="prop-two">
            <div class="prop-row"><label>LOD<select id="lod-select"><option value="far">far (all)</option><option value="base">base</option><option value="detail">detail</option></select></label></div>
            <div class="prop-row"><label>BONE<select id="bone-select"></select></label></div>
          </div>
        </div>
        <div class="field-grid">
          <label>X<input id="tx" type="number" step="0.05"/></label>
          <label>Y<input id="ty" type="number" step="0.05"/></label>
          <label>Z<input id="tz" type="number" step="0.05"/></label>
          <label>RX<input id="rx" type="number" step="1"/></label>
          <label>RY<input id="ry" type="number" step="1"/></label>
          <label>RZ<input id="rz" type="number" step="1"/></label>
          <label>SX<input id="sx" type="number" step="0.05"/></label>
          <label>SY<input id="sy" type="number" step="0.05"/></label>
          <label>SZ<input id="sz" type="number" step="0.05"/></label>
        </div>
        <button id="apply" class="wide sm">Áp dụng transform</button>
      </div>
      <div class="section-box">
        <div class="panel-head"><strong>Bảng màu</strong><span>Đổi hàng loạt</span></div>
        <div id="palette-list" class="palette-list"></div>
      </div>

      <p class="tip">Phím tắt: <b>Space</b> Play · <b>G/R/S</b> Gizmo · <b>B</b> Bones · <b>L</b> LOD · <b>K</b> Key · <b>1–6</b> Camera · <b>Ctrl+Z/Y</b> Undo/Redo.</p>
    </aside>

    <div class="viewport">
      <div class="viewport-tools">
        <div class="tool-left">
          <span class="badge" id="hud-badge">● STUDIO V3 · ACES · -- FPS</span>
          <div class="hud-pills">
            <button id="lod-btn">LOD: FULL</button>
            <button id="bones-btn">Bones</button>
            <button id="spin-btn">Spin</button>
            <button id="grid-btn" class="active">Grid</button>
            <select id="light-select" aria-label="Ánh sáng">
              <option value="studio" selected>Studio</option>
              <option value="day">Day</option>
              <option value="night">Night</option>
              <option value="warm">Warm</option>
            </select>
            <button id="qa-btn">QA Check</button>
          </div>
        </div>
        <div class="camera-tools">
          <button data-camera="front">Front</button>
          <button data-camera="side">Side</button>
          <button data-camera="rear">Rear</button>
          <button data-camera="top">Top</button>
          <button data-camera="bottom">Bottom</button>
          <button data-camera="iso">Iso</button>
          <button id="proof4" title="Xuất bảng 4 góc ISO/Front/Side/Top">4-Góc</button>
          <button id="capture" title="Tải ảnh PNG viewport">PNG</button>
        </div>
      </div>

      <div id="qa-panel" class="qa-panel" hidden></div>

      <div class="gizmo-tools">
        <button data-mode="translate" class="mode active" title="Di chuyển (G)">G</button>
        <button data-mode="rotate" class="mode" title="Xoay (R)">R</button>
        <button data-mode="scale" class="mode" title="Scale (S)">S</button>
      </div>

      <div id="canvas"></div>

      <div class="timeline">
        <div class="timeline-label">
          <strong>Animation <label class="loop-check"><input id="loop-toggle" type="checkbox" checked/> Loop</label></strong>
          <span id="timecode">0.00s / 0.00s</span>
        </div>
        <select id="clip-select" aria-label="Animation clip"></select>
        <select id="speed-select" aria-label="Tốc độ phát">
          <option value="0.25">0.25x</option>
          <option value="0.5">0.5x</option>
          <option value="1" selected>1x</option>
          <option value="1.5">1.5x</option>
          <option value="2">2x</option>
        </select>
        <button id="play" class="play" title="Play / Pause (Space)">▶</button>
        <div class="scrub-wrap">
          <input id="timeline-range" type="range" min="0" max="2000" value="0" step="10" aria-label="Scrub animation"/>
          <div id="key-markers" class="key-markers"></div>
        </div>
        <div class="key-btns">
          <select id="channel-select" aria-label="Kênh keyframe">
            <option value="ROTATION" selected>ROT</option>
            <option value="TRANSLATION">POS</option>
            <option value="SCALE">SCL</option>
          </select>
          <button id="key" class="key sm" title="Thêm keyframe (K)">＋ Key</button>
          <button id="del-key" class="sm" title="Xóa keyframe gần nhất">✕</button>
        </div>
      </div>
    </div>
  </section>

  <footer>
    <span id="status">Sẵn sàng · LDPet Studio V2</span>
    <span>Minecraft 1.21.11 PNG + Procedural Pixel Textures · Local-first</span>
  </footer>
</main>`;

// ── Wire Events ─────────────────────────────────────────────────────────────
const canvas = document.querySelector('#canvas')!;
canvas.appendChild(renderer.domElement);

document.querySelector('#undo')!.addEventListener('click', undo);
document.querySelector('#redo')!.addEventListener('click', redo);
document.querySelector('#add-part')!.addEventListener('click', addPart);
document.querySelector('#add-bone')!.addEventListener('click', addChildBone);
document.querySelector('#dup-sel')!.addEventListener('click', duplicateSelected);
document.querySelector('#del-sel')!.addEventListener('click', deleteSelected);
document.querySelector('#export')!.addEventListener('click', exportLdpet);
document.querySelector('#save')!.addEventListener('click', () => void saveToDisk());
document.querySelector('#capture')!.addEventListener('click', captureViewport);
document.querySelector('#proof4')!.addEventListener('click', captureProofSheet4);
document.querySelector('#light-select')!.addEventListener('change', (ev) => {
  applyLightingPreset((ev.target as HTMLSelectElement).value as typeof lightingPreset);
});
document.querySelector('#channel-select')!.addEventListener('change', (ev) => {
  keyChannel = (ev.target as HTMLSelectElement).value as typeof keyChannel;
  updateKeyMarkers();
});
document.querySelector('#apply')!.addEventListener('click', applyInspectorTransform);
document.querySelector('#mat-select')!.addEventListener('change', applyPartProps);
document.querySelector('#lod-select')!.addEventListener('change', applyPartProps);
document.querySelector('#bone-select')!.addEventListener('change', applyPartProps);
document.querySelector('#key')!.addEventListener('click', addKeyframe);
document.querySelector('#del-key')!.addEventListener('click', removeKeyframe);
document.querySelector('#import')!.addEventListener('click', () => (document.querySelector('#file-input') as HTMLInputElement).click());
document.querySelector('#file-input')!.addEventListener('change', (ev) => {
  const file = (ev.target as HTMLInputElement).files?.[0];
  (ev.target as HTMLInputElement).value = '';
  if (file) void importLdpet(file);
});

document.querySelector('#library-select')!.addEventListener('change', (ev) => {
  const file = (ev.target as HTMLSelectElement).value;
  if (file) void loadArchiveByFile(file);
});
document.querySelector('#library-refresh')!.addEventListener('click', () => void refreshLibrary());
document.querySelector('#tree-search')!.addEventListener('input', (ev) => {
  treeQuery = (ev.target as HTMLInputElement).value;
  renderTree();
});

document.querySelector('#gen-run')!.addEventListener('click', () => {
  const arch = (document.querySelector<HTMLSelectElement>('#gen-archetype')?.value ?? 'noble_beast') as GeneratorArchetype;
  const pal = document.querySelector<HTMLSelectElement>('#gen-palette')?.value ?? 'astral_gold';
  pushUndo();
  const bundle = generateStudioCreature(arch, pal);
  model = bundle.model;
  clips = bundle.clips;
  activeArchiveFile = `${arch}_${pal}.ldpet`;
  activeClipId = model.animations[0] ?? '';
  prevClipId = '';
  clipBlend = 1;
  currentTime = 0;
  selected = '';
  renderModel();
  cameraPreset('iso');
  setStatus(`Đã tạo ${model.displayName} (${model.bones.length}b · ${model.parts.length}p · QA ${lastQa?.score ?? 100}/100)`);
});

document.querySelector('#lod-btn')!.addEventListener('click', () => {
  lodMode = lodMode === 'full' ? 'base' : lodMode === 'base' ? 'far' : 'full';
  applyLodVisibility();
});
document.querySelector('#bones-btn')!.addEventListener('click', (ev) => {
  showBones = !showBones;
  (ev.currentTarget as HTMLButtonElement).classList.toggle('active', showBones);
  updateSkeletonOverlay();
});
document.querySelector('#spin-btn')!.addEventListener('click', (ev) => {
  turntable = !turntable;
  (ev.currentTarget as HTMLButtonElement).classList.toggle('active', turntable);
});
document.querySelector('#grid-btn')!.addEventListener('click', (ev) => {
  showGrid = !showGrid;
  (ev.currentTarget as HTMLButtonElement).classList.toggle('active', showGrid);
  grid.visible = showGrid && camera.position.y > grid.position.y;
  shadowFloor.visible = showGrid;
});
document.querySelector('#qa-btn')!.addEventListener('click', () => {
  updateQa();
  const panel = document.querySelector<HTMLElement>('#qa-panel')!;
  panel.hidden = !panel.hidden;
});

document.querySelector('#play')!.addEventListener('click', () => {
  const clip = clips[activeClipId];
  if (!playing && clip && currentTime >= clip.durationSeconds) currentTime = 0;
  playing = !playing;
  updateClipUi();
});
document.querySelector('#loop-toggle')!.addEventListener('change', (ev) => {
  const clip = clips[activeClipId];
  if (clip) clip.loop = (ev.target as HTMLInputElement).checked;
});
document.querySelector('#speed-select')!.addEventListener('change', (ev) => {
  playbackSpeed = Number((ev.target as HTMLSelectElement).value) || 1;
});
document.querySelector('#clip-select')!.addEventListener('change', (ev) => {
  const nextId = (ev.target as HTMLSelectElement).value;
  if (nextId !== activeClipId && clips[activeClipId]) {
    prevClipId = activeClipId;
    prevClipTime = currentTime;
    clipBlend = playing ? 0 : 1;
  }
  activeClipId = nextId;
  currentTime = 0;
  applyAnimation(currentTime);
  updateClipUi();
});
document.querySelector('#timeline-range')!.addEventListener('input', (ev) => {
  prevClipId = '';
  clipBlend = 1;
  currentTime = Number((ev.target as HTMLInputElement).value) / 1000;
  applyAnimation(currentTime);
  updateClipUi();
});

document.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach((btn) =>
  btn.addEventListener('click', () => cameraPreset(btn.dataset.camera!))
);
function setGizmoMode(mode: typeof transformMode): void {
  transformMode = mode;
  transform.setMode(mode);
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((x) => x.classList.toggle('active', x.dataset.mode === mode));
}
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) =>
  btn.addEventListener('click', () => setGizmoMode(btn.dataset.mode as typeof transformMode))
);

renderer.domElement.addEventListener('pointerdown', (ev) => {
  pointerDown = { x: ev.clientX, y: ev.clientY };
});
renderer.domElement.addEventListener('pointerup', (ev) => {
  if (Math.hypot(ev.clientX - pointerDown.x, ev.clientY - pointerDown.y) > 4) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((ev.clientX - rect.left) / rect.width) * 2 - 1,
    -((ev.clientY - rect.top) / rect.height) * 2 + 1
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, camera);
  const visible = [...handles.values()].filter((m) => m.visible);
  const hit = raycaster.intersectObjects(visible)[0];
  if (hit?.object.userData.id) select(hit.object.userData.id, 'part');
});
transform.addEventListener('dragging-changed', (ev) => {
  const dragging = (ev as { value: boolean }).value;
  controls.enabled = !dragging;
  if (dragging) pushUndo();
});
transform.addEventListener('objectChange', updateSelectionFromObject);

window.addEventListener('keydown', (ev) => {
  const tag = (ev.target as HTMLElement | null)?.tagName ?? '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
    ev.preventDefault();
    if (ev.shiftKey) redo();
    else undo();
    return;
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') {
    ev.preventDefault();
    redo();
    return;
  }
  switch (ev.key.toLowerCase()) {
    case 'g': setGizmoMode('translate'); break;
    case 'r': setGizmoMode('rotate'); break;
    case 's': setGizmoMode('scale'); break;
    case ' ':
      ev.preventDefault();
      document.querySelector<HTMLButtonElement>('#play')!.click();
      break;
    case 'k': addKeyframe(); break;
    case 'l': document.querySelector<HTMLButtonElement>('#lod-btn')!.click(); break;
    case 'b': document.querySelector<HTMLButtonElement>('#bones-btn')!.click(); break;
    case 'delete': deleteSelected(); break;
    case '1': cameraPreset('iso'); break;
    case '2': cameraPreset('front'); break;
    case '3': cameraPreset('side'); break;
    case '4': cameraPreset('rear'); break;
    case '5': cameraPreset('top'); break;
    case '6': cameraPreset('bottom'); break;
  }
});

// ── Init & Render Loop ──────────────────────────────────────────────────────
function resize(): void {
  const e = canvas as HTMLElement;
  const w = Math.max(e.clientWidth, 1);
  const h = Math.max(e.clientHeight, 1);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
renderModel();
resize();

const params = new URLSearchParams(location.search);
if (params.get('clean') === '1') {
  const style = document.createElement('style');
  style.textContent =
    'header.topbar,aside.sidebar,footer,.viewport-tools,.gizmo-tools,.hud-pills,.timeline,.qa-panel{display:none!important}.layout{display:block!important;height:100vh!important}.viewport{height:100vh!important;border:0!important;border-radius:0!important}#canvas{height:100vh!important;width:100vw!important;inset:0!important}main{height:100vh!important;padding:0!important;gap:0!important;display:block!important}';
  document.head.appendChild(style);
  setTimeout(resize, 0);
}

const loadUrl = params.get('load');
void (async () => {
  const lib = await refreshLibrary();
  if (loadUrl) {
    const resp = await fetch(loadUrl);
    if (resp.ok) {
      const buf = await resp.arrayBuffer();
      const fname = loadUrl.split('/').pop() ?? 'model.ldpet';
      await importLdpet(new File([buf], fname, { type: 'application/zip' }));
      const sel = document.querySelector<HTMLSelectElement>('#library-select');
      if (sel && lib.some((it) => it.file === fname)) sel.value = fname;
    }
  } else if (lib.some((it) => it.file === 'jade_dragon.ldpet')) {
    await loadArchiveByFile('jade_dragon.ldpet');
  } else if (lib.length > 0) {
    await loadArchiveByFile(lib[0].file);
  }
  const clipParam = params.get('clip');
  if (clipParam && clips[clipParam]) activeClipId = clipParam;
  const tParam = Number(params.get('t') ?? '0');
  if (Number.isFinite(tParam) && tParam > 0) {
    currentTime = tParam;
    applyAnimation(currentTime);
  }
  if (params.get('bones') === '1') {
    showBones = true;
    document.querySelector('#bones-btn')?.classList.add('active');
    updateSkeletonOverlay();
  }
  const lightParam = params.get('light');
  if (lightParam === 'day' || lightParam === 'night' || lightParam === 'warm' || lightParam === 'studio') {
    applyLightingPreset(lightParam);
  }
  resize();
  cameraPreset(params.get('camera') ?? 'iso');
  await waitAllTextures();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      (window as unknown as { __LDPET_READY?: boolean }).__LDPET_READY = true;
    })
  );
})();

let last = performance.now();
function loop(now = performance.now()): void {
  const delta = Math.min((now - last) / 1000, 0.1);
  last = now;

  if (playing) {
    const clip = clips[activeClipId];
    if (clip) {
      currentTime += delta * playbackSpeed;
      if (currentTime >= clip.durationSeconds) {
        if (clip.loop && clip.durationSeconds > 0) currentTime %= clip.durationSeconds;
        else {
          currentTime = clip.durationSeconds;
          playing = false;
        }
      }
      if (clipBlend < 1) {
        clipBlend = Math.min(1, clipBlend + delta / BLEND_DURATION_SEC);
        if (clipBlend >= 1) prevClipId = '';
      }
      applyAnimation(currentTime);
      updateClipUi();
    }
  }

  if (turntable && !transform.dragging) {
    root.rotation.y += delta * 0.55;
    updateSkeletonOverlay();
  }

  controls.update();
  grid.visible = showGrid && camera.position.y > grid.position.y;
  shadowFloor.visible = showGrid && camera.position.y > shadowFloor.position.y;
  renderer.render(scene, camera);
  fpsFrames++;
  if (now - fpsLastTime >= 500) {
    currentFps = Math.round((fpsFrames * 1000) / (now - fpsLastTime));
    fpsFrames = 0;
    fpsLastTime = now;
    const badge = document.querySelector('#hud-badge');
    if (badge) {
      badge.textContent = `● STUDIO V3 · ${lightingPreset.toUpperCase()} · ${currentFps} FPS · ${model.parts.length}p`;
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
