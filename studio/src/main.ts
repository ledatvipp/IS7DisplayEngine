import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {TransformControls} from 'three/examples/jsm/controls/TransformControls.js';
import {unzipSync, zipSync} from 'fflate';
import './style.css';

type Vec3=[number,number,number];
type Quat=[number,number,number,number];
type Part={id:string;bone:string;type:'block'|'item';blockState?:string;itemMaterial?:string;translation:Vec3;rotation:Quat;scale:Vec3;origin?:'center'|'corner';lodGroup:string};
type Bone={id:string;parent?:string;pivot:Vec3;rotation?:Quat;scale?:Vec3};
type Track={bone:string;channel:'TRANSLATION'|'ROTATION'|'SCALE';keys:{t:number;value:Vec3|Quat}[]};
type Clip={schemaVersion:1;id:string;durationSeconds:number;loop:boolean;tracks:Track[];events:unknown[]};
type Model={schemaVersion:1;id:string;displayName:string;units:'block';basis:'engine_y_up_z_forward';bones:Bone[];parts:Part[];animations:string[]};

const identity:Quat=[0,0,0,1];
const cloneQuat=(q:Quat):Quat=>[q[0],q[1],q[2],q[3]];
let model:Model={schemaVersion:1,id:'studio:calibration',displayName:'Studio Calibration',units:'block',basis:'engine_y_up_z_forward',bones:[{id:'root',pivot:[0,0,0],rotation:identity,scale:[1,1,1]}],parts:[],animations:['studio:idle']};
let clips:Record<string,Clip>={'studio:idle':{schemaVersion:1,id:'studio:idle',durationSeconds:2,loop:true,tracks:[{bone:'root',channel:'ROTATION',keys:[{t:0,value:identity},{t:1,value:[0,0.087156,0,0.996195]},{t:2,value:identity}]}],events:[]}};
let activeClipId='studio:idle';
let selected=''; let selectedKind:'part'|'bone'='part'; let currentTime=0; let playing=false; let transformMode:'translate'|'rotate'|'scale'='translate';

const scene=new THREE.Scene(); scene.background=new THREE.Color('#0b1119');
const camera=new THREE.PerspectiveCamera(42,1,.01,200); camera.position.set(3,2.4,4);
const renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.shadowMap.enabled=true;
const controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.dampingFactor=.08; controls.target.set(0,.35,0);
const transform=new TransformControls(camera,renderer.domElement); scene.add(transform.getHelper());
const root=new THREE.Group(); scene.add(root); const grid=new THREE.GridHelper(12,24,0x3a5368,0x1a2836); grid.position.y=-1; scene.add(grid);
scene.add(new THREE.HemisphereLight(0xbcd2e4,0x594c43,1.44)); const key=new THREE.DirectionalLight(0xffe3bd,2.5); key.position.set(4,6,5); key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.003;key.shadow.bias=-.00008; scene.add(key); const fill=new THREE.DirectionalLight(0x97cbff,1.25); fill.position.set(-4,2,-3); scene.add(fill);
const handles=new Map<string,THREE.Mesh>(); const bones=new Map<string,THREE.Group>(); let pointerDown={x:0,y:0};
const materialColor=(state?:string)=>{const s=state??''; if(s.includes('lime'))return 0xb4d66b; if(s.includes('green'))return 0x5f913b; if(s.includes('gold')||s.includes('ochre')||s.includes('copper'))return 0xd99b42; if(s.includes('bone')||s.includes('white')||s.includes('quartz'))return 0xd9e3e9; if(s.includes('black')||s.includes('polished_blackstone'))return 0x26313d; if(s.includes('red'))return 0xb95050; if(s.includes('sea_lantern')||s.includes('froglight'))return 0x78c9b8; return 0xc86c3f;};
const textureLoader=new THREE.TextureLoader();
const textureCache=new Map<string,THREE.Texture>();
const blockTextures:Record<string,{side:string;top?:string}>={
 'minecraft:emerald_block':{side:'emerald_block.png'},
 'minecraft:oxidized_copper':{side:'oxidized_copper.png'},
 'minecraft:gold_block':{side:'gold_block.png'},
 'minecraft:smooth_sandstone':{side:'sandstone_top.png'},
 'minecraft:green_concrete':{side:'green_concrete.png'},
 'minecraft:lime_concrete':{side:'lime_concrete.png'},
 'minecraft:orange_concrete':{side:'orange_concrete.png'},
 'minecraft:black_concrete':{side:'black_concrete.png'},
 'minecraft:polished_blackstone':{side:'polished_blackstone.png'},
 'minecraft:sea_lantern':{side:'sea_lantern.png'},
 'minecraft:bone_block':{side:'bone_block_side.png',top:'bone_block_top.png'},
 'minecraft:ochre_froglight':{side:'ochre_froglight_side.png',top:'ochre_froglight_top.png'}
};
const loadTexture=(file:string)=>{const cached=textureCache.get(file);if(cached)return cached;const texture=textureLoader.load('/minecraft/textures/block/'+file);texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.NearestFilter;texture.minFilter=THREE.NearestMipmapLinearFilter;textureCache.set(file,texture);return texture;};
const blockMaterials=(state?:string):THREE.MeshStandardMaterial|THREE.MeshStandardMaterial[]=>{const color=materialColor(state);const def=state?blockTextures[state]:undefined;if(!def)return new THREE.MeshStandardMaterial({color,roughness:.78,metalness:state?.includes('copper')?.35:0});const side=loadTexture(def.side);const top=loadTexture(def.top??def.side);const make=(map:THREE.Texture)=>new THREE.MeshStandardMaterial({color:0xffffff,map,roughness:.78,metalness:state?.includes('copper')?.35:0,emissiveMap:map,emissive:0xffffff,emissiveIntensity:state==='minecraft:ochre_froglight'?.42:.038});if(!def.top)return make(side);return [make(side),make(side),make(top),make(top),make(side),make(side)];};

const readVec=(value:unknown, fallback:Vec3):Vec3=>{if(Array.isArray(value)&&value.length===3)return value.map(Number) as Vec3;if(value&&typeof value==='object'&&'x' in value&&'y' in value&&'z' in value){const v=value as {x:number;y:number;z:number};return [Number(v.x),Number(v.y),Number(v.z)];}return fallback;};
const readQuat=(value:unknown):Quat=>{if(Array.isArray(value)&&value.length===4)return value.map(Number) as Quat;if(value&&typeof value==='object'&&'x' in value&&'y' in value&&'z' in value&&'w' in value){const q=value as {x:number;y:number;z:number;w:number};return [Number(q.x),Number(q.y),Number(q.z),Number(q.w)];}return cloneQuat(identity);};
const asPart=(p:Partial<Part>):Part=>({id:String(p.id),bone:String(p.bone??'root'),type:p.type==='item'?'item':'block',blockState:p.blockState,itemMaterial:p.itemMaterial,translation:readVec(p.translation,[0,0,0]),rotation:readQuat(p.rotation),scale:readVec(p.scale,[1,1,1]),origin:p.origin==='corner'?'corner':'center',lodGroup:String(p.lodGroup??'base')});
const asBone=(b:Partial<Bone>):Bone=>({id:String(b.id),parent:b.parent?String(b.parent):undefined,pivot:readVec(b.pivot,[0,0,0]),rotation:readQuat(b.rotation),scale:readVec(b.scale,[1,1,1])});
function setField(id:string,value:number){const el=document.querySelector(`#${id}`) as HTMLInputElement|null;if(el)el.value=value.toFixed(3);}
function selectedObject(){return selectedKind==='bone'?bones.get(selected):handles.get(selected);}
function refreshInspector(){const item=selectedKind==='part'?model.parts.find(p=>p.id===selected):model.bones.find(b=>b.id===selected);document.querySelector('#inspector-title')!.textContent=item?`${selectedKind==='part'?'Part':'Bone'} · ${selected}`:'Inspector';if(!item)return;const v=selectedKind==='part'?(item as Part).translation:(item as Bone).pivot;setField('tx',v[0]);setField('ty',v[1]);setField('tz',v[2]);const rotation=selectedKind==='part'?(item as Part).rotation:(item as Bone).rotation;const e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion(...readQuat(rotation)));setField('rx',THREE.MathUtils.radToDeg(e.x));setField('ry',THREE.MathUtils.radToDeg(e.y));setField('rz',THREE.MathUtils.radToDeg(e.z));const scale=selectedKind==='part'?(item as Part).scale:(item as Bone).scale??[1,1,1];setField('sx',scale[0]);setField('sy',scale[1]);setField('sz',scale[2]);document.querySelectorAll('[data-kind]').forEach(el=>el.classList.toggle('active',(el as HTMLElement).dataset.kind===selectedKind&&(el as HTMLElement).dataset.id===selected));}
function renderTree(){const el=document.querySelector('#tree')!;el.innerHTML=model.bones.map(b=>`<div class="tree-group"><button class="tree-item bone-row" data-kind="bone" data-id="${b.id}"><span>◇</span>${b.id}<small>${b.parent??'root'}</small></button>${model.parts.filter(p=>p.bone===b.id).map(p=>`<button class="tree-item part-row" data-kind="part" data-id="${p.id}"><span>▣</span>${p.id}<small>${p.lodGroup}</small></button>`).join('')}</div>`).join('')||'<p class="muted">Chưa có bone hoặc part.</p>';el.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(button=>button.addEventListener('click',()=>select(button.dataset.id!,button.dataset.kind as 'part'|'bone')));document.querySelector('#stats')!.textContent=`${model.bones.length} bones · ${model.parts.length} parts`;refreshInspector();}
function disposeMaterial(material:THREE.Material|THREE.Material[]){for(const item of Array.isArray(material)?material:[material])item.dispose();}
function clearScene(){handles.forEach(mesh=>{mesh.geometry.dispose();disposeMaterial(mesh.material);root.remove(mesh);});handles.clear();bones.clear();root.clear();}
function renderModel(){transform.detach();clearScene();for(const b of model.bones){const group=new THREE.Group();group.name=`bone:${b.id}`;group.position.set(...b.pivot);group.quaternion.set(...readQuat(b.rotation));group.scale.set(...(b.scale??[1,1,1]));bones.set(b.id,group);const parent=b.parent?bones.get(b.parent):root;(parent??root).add(group);}for(const p of model.parts){const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),blockMaterials(p.blockState));if(p.type==='block'&&p.origin==='corner')mesh.geometry.translate(.5,.5,.5);mesh.castShadow=true;mesh.receiveShadow=true;mesh.position.set(...p.translation);mesh.quaternion.set(...p.rotation);mesh.scale.set(...p.scale);mesh.userData={id:p.id,kind:'part'};(bones.get(p.bone)??root).add(mesh);handles.set(p.id,mesh);}if(selectedObject())transform.attach(selectedObject()!);transform.setMode(transformMode);renderTree();applyAnimation(currentTime);updateClipUi();}
function select(id:string,kind:'part'|'bone'='part'){selected=id;selectedKind=kind;const object=selectedObject();if(object)transform.attach(object);else transform.detach();refreshInspector();}
function updateSelectionFromObject(){const object=selectedObject();if(!object)return;if(selectedKind==='part'){const p=model.parts.find(x=>x.id===selected);if(!p)return;p.translation=[object.position.x,object.position.y,object.position.z];p.rotation=[object.quaternion.x,object.quaternion.y,object.quaternion.z,object.quaternion.w];p.scale=[object.scale.x,object.scale.y,object.scale.z];}else{const b=model.bones.find(x=>x.id===selected);if(!b)return;b.pivot=[object.position.x,object.position.y,object.position.z];b.rotation=[object.quaternion.x,object.quaternion.y,object.quaternion.z,object.quaternion.w];b.scale=[object.scale.x,object.scale.y,object.scale.z];}refreshInspector();setStatus(`Đã cập nhật ${selected}`);}
function updateTransform(){const item=selectedKind==='part'?model.parts.find(p=>p.id===selected):model.bones.find(b=>b.id===selected);if(!item)return;const n=(id:string)=>Number((document.querySelector(`#${id}`) as HTMLInputElement).value)||0;const e=new THREE.Euler(THREE.MathUtils.degToRad(n('rx')),THREE.MathUtils.degToRad(n('ry')),THREE.MathUtils.degToRad(n('rz')));const q=new THREE.Quaternion().setFromEuler(e);if(selectedKind==='part'){const p=item as Part;p.translation=[n('tx'),n('ty'),n('tz')];p.rotation=[q.x,q.y,q.z,q.w];p.scale=[n('sx'),n('sy'),n('sz')];}else{const b=item as Bone;b.pivot=[n('tx'),n('ty'),n('tz')];b.rotation=[q.x,q.y,q.z,q.w];b.scale=[n('sx'),n('sy'),n('sz')];}renderModel();select(selected,selectedKind);setStatus('Đã áp dụng transform');}
function addPart(){const id=`part_${model.parts.length+1}`;model.parts.push(asPart({id,bone:model.bones[0]?.id??'root',type:'block',blockState:'minecraft:orange_wool',translation:[0,.5,0],scale:[.6,.6,.6],lodGroup:'base'}));renderModel();select(id,'part');setStatus(`Đã thêm ${id}`);}
function setStatus(text:string){document.querySelector('#status')!.textContent=text;}
function updateClipUi(){const selectEl=document.querySelector('#clip-select') as HTMLSelectElement|null;const ids=[...new Set([...model.animations,...Object.keys(clips)])];if(selectEl){selectEl.innerHTML=ids.map(id=>`<option value="${id}" ${id===activeClipId?'selected':''}>${id}${clips[id]?'':' · reference'}</option>`).join('');selectEl.value=activeClipId;}const clip=clips[activeClipId];const range=document.querySelector('#timeline-range') as HTMLInputElement|null;if(range){range.max=String(Math.round((clip?.durationSeconds??2)*1000));range.value=String(Math.round(currentTime*1000));}document.querySelector('#timecode')!.textContent=`${currentTime.toFixed(2)}s / ${(clip?.durationSeconds??0).toFixed(2)}s`;document.querySelector('#play')!.textContent=playing?'❚❚':'▶';}
function quatAt(track:Track,time:number){const keys=track.keys;if(!keys.length)return cloneQuat(identity);if(time<=keys[0].t)return readQuat(keys[0].value);if(time>=keys[keys.length-1].t)return readQuat(keys[keys.length-1].value);let i=1;while(i<keys.length&&keys[i].t<time)i++;const a=keys[i-1],b=keys[i],t=(time-a.t)/(b.t-a.t);const qa=new THREE.Quaternion(...readQuat(a.value)),qb=new THREE.Quaternion(...readQuat(b.value));return qa.slerp(qb,t).toArray() as Quat;}
function vecAt(track:Track,time:number,base:Vec3):Vec3{const keys=track.keys;if(!keys.length)return base;if(time<=keys[0].t)return readVec(keys[0].value,base);if(time>=keys[keys.length-1].t)return readVec(keys[keys.length-1].value,base);let i=1;while(i<keys.length&&keys[i].t<time)i++;const a=keys[i-1],b=keys[i],t=(time-a.t)/(b.t-a.t),av=readVec(a.value,base),bv=readVec(b.value,base);return [av[0]+(bv[0]-av[0])*t,av[1]+(bv[1]-av[1])*t,av[2]+(bv[2]-av[2])*t];}
function applyAnimation(time:number){const clip=clips[activeClipId];for(const b of model.bones){const g=bones.get(b.id);if(!g)continue;g.position.set(...b.pivot);g.quaternion.set(...readQuat(b.rotation));g.scale.set(...(b.scale??[1,1,1]));}if(!clip)return;for(const track of clip.tracks){const g=bones.get(track.bone);const b=model.bones.find(x=>x.id===track.bone);if(!g||!b)continue;if(track.channel==='ROTATION')g.quaternion.set(...quatAt(track,time));if(track.channel==='TRANSLATION')g.position.set(...vecAt(track,time,b.pivot));if(track.channel==='SCALE')g.scale.set(...vecAt(track,time,b.scale??[1,1,1]));}if(selectedObject()&&!transform.dragging)transform.attach(selectedObject()!);refreshInspector();}
function addKeyframe(){const boneId=selectedKind==='bone'?selected:(model.parts.find(p=>p.id===selected)?.bone??'root');const clip=clips[activeClipId]??(clips[activeClipId]={schemaVersion:1,id:activeClipId,durationSeconds:2,loop:true,tracks:[],events:[]});let track=clip.tracks.find(t=>t.bone===boneId&&t.channel==='ROTATION');if(!track){track={bone:boneId,channel:'ROTATION',keys:[]};clip.tracks.push(track);}const g=bones.get(boneId);if(!g)return;track.keys=track.keys.filter(k=>Math.abs(k.t-currentTime)>.001);track.keys.push({t:currentTime,value:[g.quaternion.x,g.quaternion.y,g.quaternion.z,g.quaternion.w]});track.keys.sort((a,b)=>a.t-b.t);setStatus(`Đã thêm keyframe cho ${boneId} tại ${currentTime.toFixed(2)}s`);updateClipUi();}
function exportLdpet(){const encoder=new TextEncoder();const animationIds=[...new Set([...model.animations,...Object.keys(clips)])];const entries:Record<string,Uint8Array>={'manifest.json':encoder.encode(JSON.stringify({formatVersion:1,modelId:model.id,modelPath:'model.json'},null,2)+'\n'),'model.json':encoder.encode(JSON.stringify({...model,animations:animationIds},null,2)+'\n')};for(const clip of Object.values(clips)){entries[`animations/${clip.id.replace(/[^A-Za-z0-9_-]+/g,'_')}.json`]=encoder.encode(JSON.stringify(clip,null,2)+'\n');}const bytes=zipSync(entries,{level:6});const blob=new Blob([bytes],{type:'application/zip'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${model.id.replace(/[^A-Za-z0-9_-]+/g,'_')}.ldpet`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),0);setStatus(`Đã export ${Object.keys(entries).length} JSON entries`);}
function orderBones(input:Bone[]){
  const byId=new Map(input.map(b=>[b.id,b]));
  if(byId.size!==input.length)throw new Error('Trùng ID xương');
  const ordered=new Map<string,Bone>();
  for(const b of input){
    const chain=new Set<Bone>();
    let current:Bone|undefined=b;
    while(current&&!ordered.has(current.id)){
      if(chain.has(current))throw new Error('Chu trình xương tại '+current.id);
      chain.add(current);
      if(!current.parent)break;
      if(!byId.has(current.parent))throw new Error('Thiếu xương cha '+current.parent);
      current=byId.get(current.parent);
    }
    for(const bone of [...chain].reverse())ordered.set(bone.id,bone);
  }
  return [...ordered.values()];
}
async function importLdpet(file:File){try{const data=unzipSync(new Uint8Array(await file.arrayBuffer()));const decoder=new TextDecoder();const parsed=JSON.parse(decoder.decode(data['model.json'])) as Partial<Model>;if(!parsed.id||!Array.isArray(parsed.bones)||!Array.isArray(parsed.parts))throw new Error('model.json thiếu id, bones hoặc parts');model={schemaVersion:1,id:String(parsed.id),displayName:String(parsed.displayName??parsed.id),units:'block',basis:'engine_y_up_z_forward',bones:orderBones(parsed.bones.map(asBone)),parts:parsed.parts.map(asPart),animations:Array.isArray(parsed.animations)?parsed.animations.map(String):[]};clips={};for(const bytes of Object.values(data)){try{const clip=JSON.parse(decoder.decode(bytes)) as Clip;if(clip.id&&Array.isArray(clip.tracks)&&typeof clip.durationSeconds==='number')clips[clip.id]={...clip,events:clip.events??[]};}catch{/* ignore non-animation JSON */}}activeClipId=model.animations[0]??Object.keys(clips)[0]??'';selected='';playing=false;currentTime=0;renderModel();cameraPreset('iso');setStatus(`Đã mở ${file.name}${model.animations.length&&!Object.keys(clips).length?' · animation chỉ là reference':''}`);}catch(error){setStatus(`Không thể mở asset: ${error instanceof Error?error.message:'dữ liệu không hợp lệ'}`);}}
function cameraPreset(name:string){
  const presets:Record<string,Vec3>={front:[0,0,1],rear:[0,0,-1],side:[1,0,0],top:[0,1,.0001],bottom:[.0001,-1,0],iso:[1,.31,.72]};
  const direction=new THREE.Vector3(...(presets[name]??presets.iso)).normalize();
  if(!handles.size)return;
  camera.zoom=name==='iso'?2.65:4;
  camera.updateProjectionMatrix();
  camera.position.copy(direction);
  camera.lookAt(0,0,0);
  root.updateMatrixWorld(true);

  // Fit the actual corners in camera space, including near-side perspective.
  const view=new THREE.Matrix4().makeRotationFromQuaternion(camera.quaternion.clone().invert());
  const ranges=new THREE.Box3();
  const slopeY=Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()/2))*.83;
  const slopeX=slopeY*camera.aspect;
  for(const mesh of handles.values()){
    mesh.geometry.computeBoundingBox();
    const bounds=mesh.geometry.boundingBox!.clone().applyMatrix4(view.clone().multiply(mesh.matrixWorld));
    const {min,max}=bounds;
    // At camera depth D the admissible interval is [x ± slope * (D - z)].
    ranges.min.min(new THREE.Vector3(min.x-slopeX*max.z,min.y-slopeY*max.z,min.z));
    ranges.max.max(new THREE.Vector3(max.x+slopeX*max.z,max.y+slopeY*max.z,max.z));
  }
  const size=ranges.max.clone().sub(ranges.min);
  // Plane limits are measured from the world origin, orbit radius from the target.
  const midZ=(ranges.min.z+ranges.max.z)/2;
  const distance=Math.max(size.z/2+.05,Math.max(size.x/slopeX,size.y/slopeY)/2-midZ);
  controls.target.lerpVectors(ranges.min,ranges.max,.5).applyQuaternion(camera.quaternion);
  camera.far=Math.max(200,distance+size.z);
  camera.updateProjectionMatrix();
  camera.position.copy(controls.target).addScaledVector(direction,distance);
  controls.update();
  grid.visible=camera.position.y>grid.position.y;
}
function captureViewport(){renderer.render(scene,camera);renderer.domElement.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${model.id.replace(/[^A-Za-z0-9_-]+/g,'_')}-preview.png`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),0);setStatus('Đã chụp PNG viewport Three.js');},'image/png');}

document.querySelector('#app')!.innerHTML=`<main><header class="topbar"><div class="brand"><span class="eyebrow">IS7 DISPLAY ENGINE · ASSET LAB</span><h1>LDPet Studio</h1><p>Chỉnh model packet-only bằng contract ZIP + JSON.</p></div><div class="actions"><button id="import">Mở asset</button><button id="add">＋ Thêm khối</button><button id="export" class="primary">⇩ Export .ldpet</button><input id="file-input" type="file" accept=".ldpet,.zip" hidden></div></header><section class="layout"><aside class="sidebar"><div class="panel-head"><strong>Hierarchy</strong><span id="stats">0 bones · 0 parts</span></div><div id="tree" class="tree"></div><hr/><div class="panel-head"><strong id="inspector-title">Inspector</strong><span>Transform</span></div><div class="field-grid"><label>X<input id="tx" type="number" step="0.05"/></label><label>Y<input id="ty" type="number" step="0.05"/></label><label>Z<input id="tz" type="number" step="0.05"/></label><label>RX<input id="rx" type="number" step="1"/></label><label>RY<input id="ry" type="number" step="1"/></label><label>RZ<input id="rz" type="number" step="1"/></label><label>SX<input id="sx" type="number" step="0.05"/></label><label>SY<input id="sy" type="number" step="0.05"/></label><label>SZ<input id="sz" type="number" step="0.05"/></label></div><button id="apply" class="wide">Áp dụng transform</button><p class="tip">Y đi lên · Z hướng trước · click một khối để chọn. Gizmo hỗ trợ kéo trực tiếp.</p></aside><div class="viewport"><div class="viewport-tools"><span class="badge">● LIVE PREVIEW · MINECRAFT TEXTURES</span><div class="camera-tools"><button data-camera="front">Front</button><button data-camera="side">Side</button><button data-camera="rear">Rear</button><button data-camera="top">Top</button><button data-camera="bottom">Bottom</button><button data-camera="iso">Iso</button><button id="capture" title="Tải ảnh PNG viewport">PNG</button></div></div><div class="gizmo-tools"><button data-mode="translate" class="mode active">G</button><button data-mode="rotate" class="mode">R</button><button data-mode="scale" class="mode">S</button></div><div id="canvas"></div><div class="timeline"><div class="timeline-label"><strong>Animation</strong><span id="timecode">0.00s / 0.00s</span></div><select id="clip-select" aria-label="Animation clip"></select><button id="play" class="play">▶</button><input id="timeline-range" type="range" min="0" max="2000" value="0" step="10" aria-label="Scrub animation"/><button id="key" class="key">＋ Key</button></div></div></section><footer><span id="status">Sẵn sàng · Asset chưa lưu</span><span>Vanilla 1.21.11 block textures · Local-first</span></footer></main>`;
const canvas=document.querySelector('#canvas')!;canvas.appendChild(renderer.domElement);document.querySelector('#add')!.addEventListener('click',addPart);document.querySelector('#export')!.addEventListener('click',exportLdpet);document.querySelector('#capture')!.addEventListener('click',captureViewport);document.querySelector('#apply')!.addEventListener('click',updateTransform);document.querySelector('#key')!.addEventListener('click',addKeyframe);document.querySelector('#import')!.addEventListener('click',()=> (document.querySelector('#file-input') as HTMLInputElement).click());document.querySelector('#file-input')!.addEventListener('change',event=>{const file=(event.target as HTMLInputElement).files?.[0];(event.target as HTMLInputElement).value='';if(file)void importLdpet(file);});
document.querySelector('#play')!.addEventListener('click',()=>{const clip=clips[activeClipId];
  if(!playing&&clip&&currentTime>=clip.durationSeconds)currentTime=0;
  playing=!playing;
  updateClipUi();});document.querySelector('#clip-select')!.addEventListener('change',event=>{activeClipId=(event.target as HTMLSelectElement).value;currentTime=0;applyAnimation(currentTime);updateClipUi();});document.querySelector('#timeline-range')!.addEventListener('input',event=>{currentTime=Number((event.target as HTMLInputElement).value)/1000;applyAnimation(currentTime);updateClipUi();});document.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach(button=>button.addEventListener('click',()=>cameraPreset(button.dataset.camera!)));document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button=>button.addEventListener('click',()=>{transformMode=button.dataset.mode as typeof transformMode;transform.setMode(transformMode);document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('active',x===button));}));
renderer.domElement.addEventListener('pointerdown',event=>{pointerDown={x:event.clientX,y:event.clientY};});renderer.domElement.addEventListener('pointerup',event=>{if(Math.hypot(event.clientX-pointerDown.x,event.clientY-pointerDown.y)>4)return;const rect=renderer.domElement.getBoundingClientRect();const pointer=new THREE.Vector2(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);const raycaster=new THREE.Raycaster();raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects([...handles.values()])[0];if(hit?.object.userData.id)select(hit.object.userData.id,'part');});transform.addEventListener('dragging-changed',event=>{controls.enabled=!(event as {value:boolean}).value;});transform.addEventListener('objectChange',updateSelectionFromObject);
renderModel();cameraPreset('iso');let last=performance.now();function resize(){const e=canvas as HTMLElement;const w=Math.max(e.clientWidth,1),h=Math.max(e.clientHeight,1);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}window.addEventListener('resize',resize);resize();function loop(now=performance.now()){const delta=Math.min((now-last)/1000,.1);last=now;if(playing){const clip=clips[activeClipId];if(clip){currentTime+=delta;if(currentTime>=clip.durationSeconds){
    if(clip.loop&&clip.durationSeconds>0)currentTime%=clip.durationSeconds;
    else {currentTime=clip.durationSeconds;playing=false;}
  }applyAnimation(currentTime);updateClipUi();}}controls.update();grid.visible=camera.position.y>grid.position.y;renderer.render(scene,camera);requestAnimationFrame(loop);}requestAnimationFrame(loop);
