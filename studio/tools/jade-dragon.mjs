// Measurements in hundredths of a block. +Z points towards the muzzle.
import {Euler, Quaternion, Vector3} from 'three';
import {strToU8, zipSync} from 'fflate';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const jade='emerald_block', mint='oxidized_copper', dark='green_concrete';
const cream='smooth_sandstone', ivory='bone_block', gold='gold_block';
const rad=Math.PI/180;
const turn=(x=0,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YXZ'));
const blocks=v=>v.map(n=>n/100);
const bones=[], parts=[];
function joint(id,parent,pivot,q=turn()){
  bones.push({id,parent,pivot:blocks(pivot),rotation:q.toArray(),scale:[1,1,1]});
  return id;
}
function box(bone,label,material,center,size,q=turn(),lodGroup='base'){
  parts.push({id:bone+'_'+label,bone,type:'block',blockState:'minecraft:'+material,
    translation:blocks(center),rotation:q.toArray(),scale:blocks(size),origin:'center',lodGroup});
}
function beam(bone,label,material,a,b,width,height=width,lod='base'){
  const mid=new Vector3(...a).lerp(new Vector3(...b),.5);
  const axis=new Vector3(...b).sub(new Vector3(...a));
  // Keep the broad faces level even on nearly backwards pointing beams.
  const yaw=Math.atan2(axis.x,axis.z)/rad;
  const pitch=-Math.atan2(axis.y,Math.hypot(axis.x,axis.z))/rad;
  box(bone,label,material,mid.toArray(),[width,height,axis.length()+Math.min(width,height)*.48],turn(pitch,yaw),lod);
}

const root=joint('root',undefined,[0,0,0]);
const head=joint('head',root,[2,73,103],turn(1,17));
bones.at(-1).scale=[.91,.91,.91];
box(head,'skull',mint,[0,1,0],[39,31,37]);
box(head,'bridge',mint,[0,-3,25],[26,15,26]);
box(head,'nose',jade,[0,-4,40],[28,13,13]);
box(head,'palate',cream,[0,-11,28],[24,5,35]);
const jaw=joint('jaw',head,[0,-12,5],turn(20));
box(jaw,'hinge',cream,[0,-2,4],[25,13,14]);
box(jaw,'mandible',cream,[0,-4,21],[20,6,38]);
box(jaw,'chin',cream,[0,-3,38],[22,8,8]);

// Spine stations are (Z,Y,diameter). The next pivot always lands on the
// previous chord end. Extra length on the outside of bends closes the belly.
const stations=[[96,72,32],[77,77,32],[61,75,32],[48,64,32],[40,47,32],
  [30,33,32],[14,28,31],[-3,31,30],[-17,43,30],[-28,57,29],[-43,66,28],
  [-59,68,27],[-74,57,25],[-87,45,23],[-101,39,20],[-114,41,17],[-123,50,14],[-129,61,11]];
const spine=[];
let parent=root, pivot=[0,72,96], last=0;
for(let i=0;i<stations.length-1;i++){
  const [z,y,w]=stations[i], [nz,ny]=stations[i+1];
  const angle=Math.atan2(ny-y,z-nz)/rad, length=Math.hypot(nz-z,ny-y);
  const id=joint('spine_'+i,parent,pivot,turn(angle-last));
  spine.push({id,angle,length,w});
  const d=w/32;
  box(id,'scale',jade,[0,4*d,-length/2],[w-(i%2)*1.3,23*d,length+8*d]);
  box(id,'belly',cream,[0,-10*d,-length/2],[w*.8-(i%2),13*d,length+11*d]);
  pivot=[0,0,-length]; parent=id; last=angle;
}

const fan=joint('fan',parent,pivot,turn(35-last));
for(const k of [-1,0,1]){
  const z=k===0?-40:-31;
  beam(fan,'plume_'+(k+1),gold,[0,0,1],[0,k*13,z*.65],8,7);
  beam(fan,'tip_'+(k+1),gold,[0,k*13,z*.65],[0,k*17-4,z],7,6);
}
for(const [index,fore] of [[4,true],[11,false]]){
  const {id,angle,length,w}=spine[index];
  for(const s of [-1,1]){
    const limb=joint((fore?'front':'rear')+(s<0?'_l':'_r'),id,[s*(w/2-4),0,-length/2],turn(-angle));
    const elbow=[s*11,fore?-11:-17,-10], heel=[s*14,fore?-20:-39,fore?9:3];
    beam(limb,'arm',mint,[0,0,0],elbow,12,13);
    beam(limb,'wrist',jade,elbow,heel,10,10);
    box(limb,'foot',jade,[s*14,heel[1]-1,heel[2]+6],[14,9,17]);
    box(limb,'cuff',gold,[s*14,heel[1]-2,heel[2]+14],[15,8,5]);
    for(const t of [-1,0,1]){
      beam(limb,'talon_'+(t+1),ivory,[s*14+t*5,heel[1]-2,heel[2]+15],
        [s*14+t*5.4,heel[1]-9,heel[2]+(t===0?24:21)],4,5,t===0?'base':'detail');
    }
  }
}

// Paired features are mirrored about the sagittal plane, never negative-scaled.
for(const s of [-1,1]){
  const side=s<0?'l':'r';
  const face=(label,material,xyz,size,q,lod)=>box(head,side+'_'+label,material,xyz,size,q,lod);
  face('nostril','black_concrete',[s*8,-2,46.6],[5,5,1.5]);
  face('socket',gold,[s*14,4,17],[12,11.5,11]);
  face('eye','ochre_froglight',[s*15.6,4.4,18.5],[10,9,10]);
  face('brow',mint,[s*12,11,22],[26,6,8],turn(0,-s*9,s*19));
  face('fang',ivory,[s*10,-15,40],[3,6,3],turn(-8),'detail');
  for(const z of [24,31])face('tooth_'+z,ivory,[s*10,-14,z],[3,4,3],turn(),'detail');
  for(const z of [22,30,38])box(jaw,side+'_tooth_'+z,ivory,[s*8,.6,z],[3,5,3],turn(),'detail');
  face('cheek',jade,[s*18,-2,2],[7,14,26],turn(-8,-s*7));
  for(let i=0;i<3;i++){
    const y=10-i*10;
    beam(head,side+'_mane_'+i,i===1?jade:mint,[s*19,y,7],[s*24,y+9,-21+i*4],6,7,'detail');
  }
  beam(head,side+'_ear',jade,[s*15,10,-10],[s*24,21,-35],9,8,'detail');
  beam(head,side+'_ear_tip',gold,[s*24,21,-35],[s*27,24,-43],7,6,'detail');
  beam(head,side+'_horn_base',gold,[s*11,14,10],[s*12,21,6],9);
  beam(head,side+'_antler',ivory,[s*12,21,6],[s*13,31,-2],7);
  beam(head,side+'_branch',ivory,[s*13,31,-2],[s*16,35,-29],7);
  beam(head,side+'_tip',ivory,[s*16,34,-29],[s*16,46,-29],7);
  beam(head,side+'_prong',ivory,[s*14,32,-12],[s*14,40,-12],6,6,'detail');
  beam(head,side+'_fork',ivory,[s*13,31,-2],[s*20,34,1],6,6,'detail');
  const whisker=joint('whisker_'+side,head,[s*11,-7,33]);
  const curve=[[0,0,0],[s*11,3,1],[s*30,0,-2],[s*31,-10,-3],[s*41,-12,-4],[s*48,-7,-7]];
  for(let i=1;i<curve.length;i++) beam(whisker,'curl_'+i,gold,curve[i-1],curve[i],2.1,2.1,'detail');
  beam(fan,side+'_feather',gold,[0,0,0],[s*10,2,-30],6,6,'detail');
}
box(head,'throat',dark,[0,-11,-4],[32,12,26]);
box(head,'crown',jade,[0,15,0],[14,7,31],turn(9));
box(head,'brow_bridge',jade,[0,5,19],[12,12,10]);
box(head,'lip',mint,[0,-9,41],[29.5,4,12]);
box(jaw,'beard',mint,[0,-7,24],[13,5,18],turn(6),'detail');
for(const i of [1,2,4,6,8,10,12,14,16]){
  const {id,w,length}=spine[i], d=w/32;
  beam(id,'crest',gold,[0,13*d,-length/2+3*d],[0,23*d,-length/2-4*d],6*d,6*d);
  beam(id,'crest_tip',gold,[0,23*d,-length/2-4*d],[0,24*d,-length/2-12*d],5*d,5*d,'detail');
}

// Author world pitch/yaw, then convert to local rotations. Absolute keys
// prevent an accumulating bend and return to the same bind pose at clip seams.
function animate(name,durationSeconds,amplitude){
  const action=name==='roar', tracks=[];
  function track(bone,sample,channel='ROTATION'){
    const keys=Array.from({length:25},(_,i)=>{
      const t=i/24;
      const value=sample(2*Math.PI*t);
      return {t:t*durationSeconds,value:channel==='ROTATION'?value.toArray():blocks(value)};
    });
    tracks.push({bone,channel,keys});
  }
  const lift=t=>(1-Math.cos(t))*.5;
  const wave=(t,i)=>Math.sin(t-i*.55)+Math.sin(i*.55);
  const orientation=(t,i)=>i<0?turn():turn(spine[i].angle+amplitude*wave(t,i),
    amplitude*.65*wave(t,i+3));
  track(root,t=>[0,action?6*lift(t):.5*amplitude*Math.sin(t),0],'TRANSLATION');
  track(head,t=>turn(1+(action?-16*lift(t):amplitude*.55*Math.sin(t)),17+4*Math.sin(t)));
  track(jaw,t=>turn(20+(action?28*lift(t)**2:3*Math.sin(t))));
  for(const side of ['l','r']){
    const sign=side==='l'?-1:1;
    track('whisker_'+side,t=>turn(0,sign*5*Math.sin(t),sign*7*Math.sin(t)));
    for(const name of ['front','rear']){
      const id=name+'_'+side;
      const bind=new Quaternion(...bones.find(b=>b.id===id).rotation);
      track(id,t=>bind.clone().multiply(turn(sign*amplitude*1.6*Math.sin(t)*(name==='front'?1:-1))));
    }
  }
  spine.forEach(({id},i)=>track(id,t=>orientation(t,i-1).invert().multiply(orientation(t,i))));
  track(fan,t=>turn(35-last+amplitude*wave(t,spine.length),0,9*Math.sin(t)));
  return {schemaVersion:1,id:'is7mc:jade_dragon_'+name,durationSeconds,loop:!action,tracks,events:[]};
}
const clips=[animate('idle',3.6,2.8),animate('glide',2.4,7),animate('roar',1.8,3)];

const model={schemaVersion:1,id:'is7mc:jade_dragon',displayName:'Jade Dragon',units:'block',
  basis:'engine_y_up_z_forward',bones,parts,animations:clips.map(c=>c.id)};
const encode=value=>strToU8(JSON.stringify(value,(_,v)=>typeof v==='number'?+v.toFixed(7):v,2)+'\n');
const save=(file,data)=>writeFileSync(new URL('../../assets/'+file,import.meta.url),data);
assert.equal(new Set(parts.map(p=>p.id)).size,parts.length);
assert(parts.length<=180);
const entries={'manifest.json':encode({formatVersion:1,modelId:model.id,modelPath:'model.json'}),'model.json':encode(model)};
save('models/jade_dragon.json',entries['model.json']);
for(const clip of clips){
  const path='animations/'+clip.id.split(':')[1]+'.json';
  entries[path]=encode(clip);
  save(path,entries[path]);
}
save('archives/jade_dragon.ldpet',zipSync(entries,{level:6,mtime:new Date(2000,0,1)}));
console.log(bones.length,'bones',parts.length,'parts',clips.length,'clips');
