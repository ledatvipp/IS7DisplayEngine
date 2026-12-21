// Reconstruct wire transforms and sample client interpolation at both update rates.
// A centered Studio block rotates about its center, but the client lerps the corner.
import {readFileSync} from 'node:fs';
import {unzipSync, strFromU8} from 'fflate';
import {Matrix4, Quaternion, Vector3} from 'three';
import {OBB} from 'three/examples/jsm/math/OBB.js';
import assert from 'node:assert/strict';

const q=v=>new Quaternion(...v).normalize();
const vec=v=>new Vector3(...v);
const matrix=(p,r,s)=>new Matrix4().compose(p,r,s);
const unit=new OBB(new Vector3(),new Vector3(.5,.5,.5));
const half=new Vector3(.5,.5,.5);
function check(file){
  const archive=unzipSync(readFileSync(file));
  const json=path=>JSON.parse(strFromU8(archive[path]));
  const {id,bones,parts,animations}=json('model.json');
  const clips=Object.keys(archive).filter(k=>k.startsWith('animations/')).map(json);
  assert.equal(clips.length,animations.length);
  assert(clips.length>=3);
  const local=parts.map(p=>matrix(vec(p.translation),q(p.rotation),vec(p.scale)));
  const base=parts.flatMap((p,i)=>p.lodGroup==='base'?[i]:[]);
  const full=parts.map((_,i)=>i);
  // A decorative fin touching both neighbours must not hide an open spine seam.
  const strips=['belly','scale','ridge'].map(label=>bones.filter(b=>/^spine_\d+$/.test(b.id))
    .map(b=>parts.findIndex(p=>p.id===b.id+'_'+label))).filter(row=>row.some(i=>i!==-1));
  let samples=0;
  function sample(clip,time){
      const state=new Map(bones.map(b=>[b.id,{pos:vec(b.pivot),rot:q(b.rotation),size:vec(b.scale)}]));
      for(const {bone,channel,keys} of clip.tracks){
        const joint=state.get(bone);
        assert(joint,bone);
        const i=keys.findIndex(k=>k.t>=time);
        const b=i<0?keys.at(-1):keys[i], a=i<=0?b:keys[i-1];
        const t=b===a?0:(time-a.t)/(b.t-a.t);
        if(channel==='ROTATION')joint.rot=q(a.value).slerp(q(b.value),t);
        else joint[channel==='TRANSLATION'?'pos':'size']=vec(a.value).lerp(vec(b.value),t);
      }
      return state;
  }
  function target(state){
      const world=new Map();
      for(const b of bones){
        const {pos,rot,size}=state.get(b.id);
        const m=matrix(pos,rot,size);
        if(b.parent)m.premultiply(world.get(b.parent));
        world.set(b.id,m);
      }
      return parts.map((p,i)=>{
        const m=world.get(p.bone).clone().multiply(local[i]);
        const pos=new Vector3(),rot=new Quaternion(),size=new Vector3();
        m.decompose(pos,rot,size);
        if(p.origin!=='corner')pos.sub(size.clone().multiplyScalar(.5).applyQuaternion(rot));
        return {pos,rot,size};
      });
  }
  function checkPath(name,duration,pose,hz=10){
    let start=target(pose(0));
    for(let tick=1;tick<=Math.ceil(duration*hz);tick++){
      const end=target(pose(Math.min(tick/hz,duration)));
      for(let step=0;step<=4;step++){
        const t=step/4;
        const boxes=start.map(({pos,rot,size},i)=>{
          const b=end[i];
          const m=matrix(pos.clone().lerp(b.pos,t),rot.clone().slerp(b.rot,t),size.clone().lerp(b.size,t));
          return unit.clone().applyMatrix4(m.setPosition(half.clone().applyMatrix4(m)));
        });
        for(const strip of strips)for(let k=1;k<strip.length;k++){
          assert(boxes[strip[k-1]].intersectsOBB(boxes[strip[k]]),
            name+' '+(tick-1+t)/hz+'s seam '+parts[strip[k]].id);
        }
        for(const group of [base,full]){
          const remaining=new Set(group.slice(1)), queue=[group[0]];
          for(const i of queue)for(const j of remaining){
            if(boxes[i].intersectsOBB(boxes[j])){
              remaining.delete(j);
              queue.push(j);
            }
          }
          assert(!remaining.size,name+' '+(tick-1+t)/hz+'s '+(group===base?'base':'full')+' detached '+[...remaining].map(i=>parts[i].id));
        }
        samples++;
      }
      start=end;
    }
  }
  for(const clip of clips){
    assert(animations.includes(clip.id));
    if(clip.id==='is7mc:citrine_hummingbird_glide'){
      // A wingbeat synchronized with the 5 Hz samples can disappear completely.
      const wing=t=>sample(clip,t).get('wing_left').rot;
      for(const hz of [5,10]){
        const rest=wing(0);
        let swing=0;
        for(let i=1;i<hz*clip.durationSeconds;i++)swing=Math.max(swing,rest.angleTo(wing(i/hz)));
        assert(swing>Math.PI/8,'Hummingbird wing undersampled at '+hz+' Hz');
      }
    }
    checkPath(clip.id,clip.durationSeconds,time=>sample(clip,time));
  }
  const steady=samples;
  for(const clip of clips)checkPath(clip.id,clip.durationSeconds,time=>sample(clip,time),5);
  const reduced=samples-steady;
  // Start each switch at four phases. The server blends local poses before
  // evaluating the skeleton. The client subsequently interpolates each block.
  for(const hz of [10,5]){
    for(const from of clips)for(const to of clips){
      if(from===to)continue;
      for(const phase of [.25,.5,.75,1]){
        const source=sample(from,phase*from.durationSeconds);
        checkPath(from.id+'@'+phase+' to '+to.id,.4,time=>{
          const state=sample(to,time);
          const u=Math.min(1,time/.35), weight=u*u*(3-2*u);
          for(const [bone,end] of state){
            const start=source.get(bone);
            end.pos.lerp(start.pos,1-weight);
            end.size.lerp(start.size,1-weight);
            end.rot.slerp(start.rot,1-weight);
          }
          return state;
        },hz);
      }
    }
  }
  console.log(id,bones.length,parts.length,base.length,clips.length,steady,samples-steady-reduced,reduced);
}
assert(process.argv.length>2,'Pass one or more .ldpet paths');
for(const file of process.argv.slice(2)){
  try{ check(file); }catch(error){console.error(file,error.message);process.exitCode=1;}
}
