import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {Box3,Matrix4,Quaternion,Vector3} from 'three';
import {OBB} from 'three/examples/jsm/math/OBB.js';

const data=unzipSync(readFileSync(process.argv[2]??new URL('../../assets/archives/jade_dragon.ldpet',import.meta.url)));
const json=name=>JSON.parse(strFromU8(data[name]));
const {bones,parts,animations}=json('model.json');
const base=parts.filter(p=>p.lodGroup==='base');
const matrix=(v,q,s)=>new Matrix4().compose(new Vector3(...v),q,new Vector3(...s));
const local=parts.map(p=>matrix(p.translation,new Quaternion(...p.rotation),p.scale));
const unit=new OBB(new Vector3(),new Vector3(.5,.5,.5));
const bounds=new Box3();
let count=0;
for(const name of Object.keys(data).filter(n=>n.startsWith('animations/'))){
  const clip=json(name);
  assert(animations.includes(clip.id));
  const tracks=new Map(clip.tracks.map(t=>[t.bone,t]));
  assert.equal(tracks.size,bones.length);
  for(let frame=0;frame<=96;frame++){
    const pose=new Map();
    for(const b of bones){
      const {channel,keys}=tracks.get(b.id);
      assert.equal(keys.length,25);
      const index=Math.min(23,Math.floor(frame/4));
      const a=keys[index], c=keys[index+1], u=frame/4-index;
      assert(Math.abs((a.t*(1-u)+c.t*u)-clip.durationSeconds*frame/96)<1e-6);
      const rot=channel==='ROTATION';
      const q=rot?new Quaternion(...a.value).slerp(new Quaternion(...c.value),u):new Quaternion(...b.rotation);
      const pos=rot?b.pivot:new Vector3(...a.value).lerp(new Vector3(...c.value),u).toArray();
      if(frame===0||frame===96){
        assert.deepEqual(pos,b.pivot);
        assert.deepEqual(q.toArray(),b.rotation);
      }
      pose.set(b.id,(b.parent?pose.get(b.parent).clone():new Matrix4()).multiply(matrix(pos,q,b.scale)));
    }
    const boxes=new Map(parts.map((p,i)=>{
      const world=pose.get(p.bone).clone().multiply(local[i]);
      if(frame===0)bounds.union(new Box3(new Vector3(-.5,-.5,-.5),new Vector3(.5,.5,.5)).applyMatrix4(world));
      return [p.id,unit.clone().applyMatrix4(world)];
    }));
    // Test all three continuous strips separately: a crest cannot bridge a broken vertebra.
    for(const strip of ['belly','scale','ridge'])for(let i=1;i<22;i++){
      assert(boxes.get('spine_'+(i-1)+'_'+strip).intersectsOBB(boxes.get('spine_'+i+'_'+strip)),clip.id+' '+frame+' '+strip+' '+i);
    }
    for(const group of [base,parts]){
      const remaining=new Set(group.map(p=>p.id));
      const connected=['head_skull'];
      remaining.delete(connected[0]);
      for(const id of connected)for(const other of remaining){
        if(boxes.get(id).intersectsOBB(boxes.get(other))){
          remaining.delete(other);
          connected.push(other);
        }
      }
      assert(!remaining.size,clip.id+' '+frame+' detached: '+[...remaining]);
    }
    count++;
  }
}
assert.equal(count,291);
console.log({frames:count,base:base.length,full:parts.length,bindSize:bounds.getSize(new Vector3()).toArray()});
