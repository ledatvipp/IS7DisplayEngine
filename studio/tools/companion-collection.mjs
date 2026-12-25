// Model coordinates in hundredths of a block, +Z toward the face.
// Every appendage is attached at its proximal pivot. Detail never supports a base part.
import {Euler,Quaternion,Vector3} from 'three';
import {strToU8,zipSync} from 'fflate';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const rad=Math.PI/180;
const rotate=(x=0,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YXZ'));
const vec=a=>new Vector3(...a);
const blocks=a=>a.map(x=>x/100);
const sides=[-1,1];
const left=s=>s<0?'left':'right';
const ink='black_concrete',snow='white_concrete',bone='bone_block',sand='smooth_sandstone',
  gold='gold_block',lamp='ochre_froglight',mint='oxidized_copper',glow='sea_lantern',jade='emerald_block',
  slate='gray_concrete',silver='light_gray_concrete',violet='amethyst_block',navy='blue_concrete',
  orange='orange_concrete',pink='pink_concrete',red='red_concrete',ice='packed_ice',cyan='cyan_concrete',
  amber='yellow_concrete',bark='brown_concrete',plum='purple_concrete',lime='lime_concrete';

// Seconds per stride, lift, forward travel, pitch, roll, signature gesture.
// Motion is relative to a planted rest position so all clips can blend locally.
const movement={
  sun_tiger:[1.6,6,10,8,4,'pounce'],cloud_leopard:[2.2,2,6,3,7,'stalk'],
  bamboo_panda:[2.8,3,1,3,13,'munch'],maple_raccoon:[1.8,3,4,6,7,'reach'],
  moon_hare:[1.2,16,6,14,1,'leap'],storm_ram:[1.4,4,8,8,4,'charge'],
  autumn_stag:[2,9,7,8,2,'bow'],ember_squirrel:[1,7,4,10,7,'nibble'],
  sapphire_macaw:[1.6,6,3,5,10,'bank'],frost_puffin:[1.2,4,2,8,15,'dive'],
  dawn_flamingo:[2.8,2,2,3,3,'balance'],royal_peacock:[3,2,1,3,5,'display'],
  citrine_hummingbird:[1.2,3,7,10,6,'dart'],lunar_moth:[2.6,8,2,6,16,'flutter'],
  garnet_bat:[1.4,7,5,9,20,'swoop'],aurora_orca:[2.4,7,5,12,3,'breach'],
  glacier_narwhal:[3,4,3,7,9,'spiral'],coral_axolotl:[1.8,2,3,4,8,'paddle'],
  eclipse_ray:[3.2,6,4,8,11,'surf'],sawtooth_shark:[1.6,1,7,3,5,'slash'],
  lotus_betta:[2.2,4,2,5,8,'flare'],lantern_angler:[2.8,2,2,4,4,'snap'],
  snow_postman:[1.6,4,2,4,15,'wave'],winter_monarch:[2.4,10,7,12,4,'rear']
};
function rig(id,displayName){
  const [period,lift,travel,pitch,roll,act]=movement[id];
  const bones=[],parts=[],motions=new Map();
  function joint(name,parent,pivot,angles=[0,0,0],motion){
    bones.push({id:name,parent,pivot:blocks(pivot),rotation:rotate(...angles).toArray(),scale:[1,1,1]});
    if(motion)motions.set(name,motion);
    return name;
  }
  function box(bone,label,material,center,size,angles=[0,0,0],detail=false){
    parts.push({id:bone+'_'+label,bone,type:'block',blockState:'minecraft:'+material,translation:blocks(center),
      rotation:rotate(...angles).toArray(),scale:blocks(size),origin:'center',lodGroup:detail?'detail':'base'});
  }
  function beam(bone,label,material,a,b,w,h=w,detail=false){
    const d=vec(b).sub(vec(a)), mid=vec(a).lerp(vec(b),.5);
    box(bone,label,material,mid.toArray(),[w,h,d.length()+Math.min(w,h)*.58],
      [-Math.atan2(d.y,Math.hypot(d.x,d.z))/rad,Math.atan2(d.x,d.z)/rad,0],detail);
  }
  function eyes(head,x,y,z,r,iris){
    for(const s of sides){
      const tag=left(s);
      box(head,tag+'_socket',ink,[s*x,y,z],[r*1.3,r*1.35,3]);
      box(head,tag+'_iris',iris,[s*x,y-.4,z+1.6],[r*.94,r,1.3]);
      box(head,tag+'_pupil',ink,[s*(x-.6),y+.2,z+2.35],[r*.54,r*.85,.8]);
      box(head,tag+'_catch',snow,[s*(x-1.3),y+1.7,z+2.9],[r*.34,r*.34,.5],[],true);
    }
  }
  // A continuous periodic wave starts at the shared reference pose.
  function clip(label,durationSeconds,strength){
    const action=label==='roar';
    const tracks=[];
    for(const b of bones){
      const root=b.id==='root';
      const grounded=['pounce','stalk','munch','reach','leap','charge','bow','nibble','wave','rear'].includes(act);
      if(label==='idle'&&grounded&&/^(fore_|hind_|shin_|foot_)/.test(b.id))continue;
      if(!root&&!motions.has(b.id))continue;
      const keys=Array.from({length:25},(_,i)=>{
        // Start and finish one-shot gestures at rest, without slowing looping gaits.
        const u=i/24, t=Math.PI*2*(action?u*u*(3-2*u):u), pulse=Math.sin(t/2)**4;
        const idleScale=label==='idle'&&grounded&&b.id==='body'?0.42:1;
        const wave=(phase=0)=>strength*idleScale*(Math.sin(t-phase)+Math.sin(phase));
        const jump=act==='leap'||act==='pounce'||act==='breach';
        const recoil=pulse*(1-1.8*Math.sin(t)), step=(1-Math.cos(t))/2;
        const y=action?(jump?26:act==='rear'?19:act==='dive'?-12:4)*pulse:
          label==='idle'?(grounded?1.1*(1-Math.cos(t)):2.2*Math.sin(t)):lift*step;
        const value=root?[0,y,action?travel*recoil:label==='idle'?0:travel*Math.sin(t)].map(n=>n/100):
          new Quaternion(...b.rotation).multiply(rotate(...motions.get(b.id)(wave,action?pulse:0,t))).normalize().toArray();
        return {t:durationSeconds*i/24,value};
      });
      tracks.push({bone:b.id,channel:root?'TRANSLATION':'ROTATION',keys});
    }
    return {schemaVersion:1,id:'is7mc:'+id+'_'+label,durationSeconds,loop:!action,tracks,events:[]};
  }
  function finish(){
    for(const part of parts)if(/_(catch|pupil|nostril|lower|tuft|tongue|claw\d|stem|inner|boot|cuff|quill_trim|crown\d)$/.test(part.id))
      part.lodGroup='detail';
    const clips=[clip('idle',2.8+period*.45,.54),clip('glide',period,1),clip('roar',1.2+period*.5,.62)];
    if(['eclipse_ray','lotus_betta','lantern_angler','snow_postman','winter_monarch'].includes(id)){
      console.log('skip flagship (owned by ldpet-v4):',id);
      return;
    }
    const model={schemaVersion:1,id:'is7mc:'+id,displayName,units:'block',basis:'engine_y_up_z_forward',
      bones,parts,animations:clips.map(c=>c.id)};
    assert.equal(new Set(parts.map(p=>p.id)).size,parts.length,id);
    assert.equal(new Set(bones.map(b=>b.id)).size,bones.length,id);
    assert(parts.length<=200&&parts.every(p=>p.scale.every(x=>x>0)),id+' '+parts.length);
    const encode=v=>strToU8(JSON.stringify(v,(_,x)=>typeof x==='number'?+x.toFixed(7):x,2)+'\n');
    const entries={'manifest.json':encode({formatVersion:1,modelId:model.id,modelPath:'model.json'}),'model.json':encode(model)};
    for(const clip of clips) entries['animations/'+clip.id.split(':')[1]+'.json']=encode(clip);
    const archive=zipSync(entries,{level:6,mtime:new Date(2000,0,1)});
    writeFileSync(new URL('../../assets/archives/'+id+'.ldpet',import.meta.url),archive);
    console.log(id,bones.length,parts.length);
  }
  const root=joint('root',undefined,[0,0,0]);
  const body=joint('body',root,[0,act==='balance'?91:act==='bow'||act==='rear'?78:60,0],[],(w,p,t)=>{
    const turn=Math.sin(t)*p;
    const pose={
      pounce:[-18*turn,0,0],stalk:[12*p,21*turn,0],munch:[-9*p,0,3*p],
      reach:[-22*p,14*p,0],leap:[-30*turn,0,0],charge:[22*p,0,0],
      bow:[17*p,0,0],nibble:[-9*p,0,7*turn],bank:[-8*p,21*p,33*p],
      dive:[41*p,0,0],balance:[0,13*p,-10*p],display:[-8*p,30*turn,0],
      dart:[26*p,0,8*turn],flutter:[-12*p,29*turn,18*p],swoop:[31*turn,15*p,-38*p],
      breach:[-48*turn,0,21*p],spiral:[-17*p,9*turn,55*p],paddle:[-4*p,26*turn,9*p],
      surf:[-12*p,10*p,39*turn],slash:[0,54*turn,0],flare:[-8*p,-23*p,12*turn],
      snap:[-17*turn,0,0],wave:[-8*p,12*p,9*p],rear:[-38*p,0,0]
    }[act];
    return [pitch*w()+pose[0],pose[1],roll*w(.2)+pose[2]];
  });
  return {body,joint,box,beam,eyes,finish};
}


// Terrestrial rigs. Different gaits, ear lengths, coats, paws and tails share a spine.
const land=[
  ['sun_tiger','Hổ Thái Dương',orange,ink,sand,glow,6,1],
  ['cloud_leopard','Báo Tuyết',silver,slate,snow,ice,5,1],
  ['bamboo_panda','Gấu Trúc',snow,ink,snow,jade,1,1.22],
  ['maple_raccoon','Gấu Mèo Lá Phong',bark,ink,sand,amber,5,.94],
  ['moon_hare','Thỏ Ngọc',snow,pink,ice,violet,1,.82],
  ['storm_ram','Cừu Sấm',slate,cyan,ice,gold,1,1.13],
  ['autumn_stag','Hươu Lá Thu',bark,orange,sand,gold,1,.89],
  ['ember_squirrel','Sóc Hạt Dẻ',orange,bark,sand,jade,6,.82]
];
for(const [id,name,fur,mark,belly,iris,links,build] of land){
  const {body,joint,box,beam,eyes,finish}=rig(id,name);
  const tiger=id==='sun_tiger', leopard=id==='cloud_leopard', bear=id==='bamboo_panda',
    mask=id==='maple_raccoon', rabbit=id==='moon_hare', ram=id==='storm_ram',
    deer=id==='autumn_stag', squirrel=id==='ember_squirrel';
  // Rump length, rib width, shoulder height, neck pitch, head and muzzle proportions.
  const [z,w,depth,rise,reach,face,chin,headPitch]={
    sun_tiger:[36,42,36,8,18,44,11,0],
    cloud_leopard:[38,31,28,4,20,34,8,-3],
    bamboo_panda:[16,56,53,29,10,54,5,2],
    maple_raccoon:[24,34,30,8,16,36,12,7],
    moon_hare:[15,31,39,24,10,34,4,0],
    storm_ram:[30,47,44,14,19,35,13,14],
    autumn_stag:[33,31,34,45,17,27,18,13],
    ember_squirrel:[12,27,41,25,8,32,6,0]
  }[id];
  const short=rabbit||bear||squirrel, h=rise;
  box(body,'ribs',fur,[0,0,0],[w,depth,2*z+3]);
  box(body,'rump',fur,[0,leopard?3:0,-z],[w*(rabbit?1.28:.97),depth*.94,24],[8]);
  box(body,'chest',fur,[0,1,z],[w*(tiger?1.12:.94),depth+3,23],[-7]);
  box(body,'bib',belly,[0,-3,z+10],[w*.64,depth*.83,10],[-10]);
  box(body,'belly',belly,[0,-depth*.39,1],[w*.76,depth*.35,z*2+6]);
  const neck=joint('neck',body,[0,depth*.23,z+3],[],(a,p)=>[3*a()+(ram?35:deer?26:mask?18:-9)*p,4*a(),0]);
  beam(neck,'ruff',fur,[0,0,0],[0,rise,reach],w*.75,depth*.6);
  beam(neck,'throat',belly,[0,-4,6],[0,rise-5,reach+5],w*.53,11);
  const head=joint('head',neck,[0,rise,reach],[headPitch],(a,p,t)=>[
    (bear||squirrel?11*Math.sin(4*t)*p:0)+4*a(.4)-8*p,(mask?21:9)*a(.6),3*a()]);
  box(head,'cranium',fur,[0,2,5],[face,bear?40:leopard?26:30,30]);
  box(head,'chin',belly,[0,-10,9],[face*.82,9,24]);
  const snout=chin;
  box(head,'muzzle',belly,[0,-5,18+snout/2],[face*(mask?.35:.54),11,snout+4]);
  box(head,'nose',rabbit?pink:ink,[0,-2,20+snout],[9,6,4]);
  box(head,'nose_glint',silver,[1,-1,22.1+snout],[4,1,1],[],true);
  const jaw=joint('jaw',head,[0,-9,13],[],(a,p)=>[3+2*a()+22*p]);
  box(jaw,'lip',belly,[0,-1,4+snout/2],[face*.46,5,9+snout]);
  if(tiger||leopard)box(jaw,'tongue',pink,[0,1,5+snout/2],[11,2,6+snout],[],true);
  if(tiger){
    for(let i=0;i<6;i++)box(body,'saddle'+i,ink,[0,depth*.49,(i-2.5)*10],[w-i%3*7,2,4],[0,i%2?8:-7],true);
  }
  if(leopard||mask)for(let i=0;i<7;i++)
    box(body,'rosette'+i,mark,[i%2?6:-6,depth*.49,(i-3)*z*.26],[7,2,6],[0,i*31],true);
  eyes(head,face*.27,4,21,bear||rabbit?8:deer?5:6,iris);
  for(const s of sides){
    const tag=left(s), ear=joint('ear_'+tag,head,[s*face*.33,leopard?11:14,0],[],(a,p)=>[6*a(.5)+(rabbit?37:0)*p,0,s*(6*a()+14*p)]);
    const height=rabbit?40:bear?9:deer?13:leopard||tiger?5:squirrel?19:10;
    const tip=[s*(deer?17:5),height,-5];
    beam(ear,'outer',bear?ink:fur,[0,0,0],tip,12,10);
    beam(ear,'inner',rabbit?pink:mark,[0,1,4],[tip[0],height-2,0],7,4,'detail');
    box(ear,'tuft',bear||mask?ink:fur,tip,[9,6,8],[0,0,s*-15]);
    box(head,tag+'_cheek',belly,[s*face*.4,-6,14],[10,10,13],[0,s*18,s*10]);
    if(!rabbit&&!bear&&!squirrel)box(head,tag+'_brow',mark,[s*face*.29,10,19],[13,4,5],[0,0,s*12]);
    if(tiger||leopard)box(head,tag+'_jowl',belly,[s*6,-6,17+snout],[13,10,10],[0,0,s*9]);
    if(bear)box(head,tag+'_ear_round',ink,[s*19,19,0],[15,14,12],[0,0,s*16]);
    if(mask)beam(head,tag+'_bandit',ink,[s*5,3,18],[s*17,6,13],10,8);
    if(mask||bear)box(head,tag+'_mask',ink,[s*11,4,19],[17,14,3.7],[0,0,s*18]);
    if(rabbit||squirrel)box(head,tag+'_incisor',bone,[s*2,-10,21+snout],[3.6,6,3]);
    else if(!bear&&!deer&&!ram)box(head,tag+'_fang',bone,[s*7,-11,17+snout],[3,8,3]);
    if(tiger||leopard||mask||squirrel||rabbit)for(let k=0;k<3;k++)
      beam(head,tag+'_whisker'+k,bone,[s*(mask?4:10),-4-k*2,18+snout/2],[s*27,1-k*6,15],.9,.9,true);
    if(deer){
      const points=[[9,12,-5],[12,28,-10],[23,40,-13],[28,54,-19]];
      for(let k=1;k<4;k++){
        const [x,y,z]=points[k], [a,b,c]=points[k-1];
        beam(head,tag+'_antler'+k,k===3?gold:sand,[s*a,b,c],[s*x,y,z],7-k);
        beam(head,tag+'_tine'+k,gold,[s*x,y-1,z],[s*(x-5),y+10,z+4],4);
      }
      for(let k=0;k<4;k++)box(head,tag+'_freckle'+k,bone,[s*12.4,8-k*4,10-k*4],[2,3,3],[],true);
    }
    if(ram){
      for(let k=0;k<9;k++){
        const a=k*.62,r=17-k*.9;
        box(head,tag+'_coil'+k,k%3?gold:amber,[s*(19+k),5+r*Math.cos(a),3-r*Math.sin(a)],[10-k*.45,10-k*.45,13-k*.55],[a/rad],false);
      }
    }
    for(let i=0;i<6;i++){
      const zz=(i-2.5)*z*.34;
      const coat=tiger||mask||squirrel?mark:leopard?slate:deer?sand:bear?ink:belly;
      if(bear&&i<4)continue;
      box(body,tag+'_coat'+i,coat,[s*w*.49,7-(i%2)*6,zz],
        [3,tiger?19-i%3*4:ram||bear?16:5,ram?9:5],[i%2?15:-12],true);
      if(leopard||deer)box(body,tag+'_spot'+i,coat,[s*w*.49,-5+(i%3)*2,zz+2],[3,3,3],[],true);
    }
    for(const front of [true,false]){
      const stride=(front?1:-1)*s, tuck=(squirrel||bear||mask)&&front;
      const hip=[s*w*.35,tuck?3:-7,front?z:-z];
      const leg=joint((front?'fore_':'hind_')+tag,body,hip,[],(a,p,t)=>[
        (rabbit?(front?22:-27):stride*(leopard?31:19))*a()+
        (tuck?28:front?-19:14)*p+(bear&&front?8*p*Math.sin(4*t):0)]);
      const shade=bear||mask?mark:fur;
      const len=deer?54:mask?22:rabbit?(front?24:28):short?26:leopard?28:36;
      const width=deer?8:bear?22:rabbit&&!front?21:leopard||mask?10:15;
      const knee=[0,-len*.49,front?-5:rabbit?13:deer?11:8];
      beam(leg,'thigh',shade,[0,1,0],knee,width,width+2);
      const shin=joint('shin_'+(front?'f':'h')+tag,leg,knee,[],(a,p)=>[(front?-13:15)*(rabbit?1:stride)*a(.5)+(rabbit&&!front?-28:10)*p]);
      const end=[0,tuck?0:-len*.51,tuck?18:front?6:deer?-12:-8];
      beam(shin,'calf',shade,[0,0,0],end,width*.78,width*.74);
      const [x,y,u]=end, foot=rabbit&&!front?27:deer?11:16;
      box(shin,'paw',deer||ram?ink:belly,[0,y,u+3],[width+2,8,foot]);
      if(!deer&&!ram)for(let k=-1;k<=1;k++)
        box(shin,'toe'+(k+1),tiger?bone:shade,[k*width*.27,y-1,u+3+foot*.47],[width*.25,5,5],[13],true);
      else box(shin,'hoof',slate,[0,y-3,u+3],[width+3,4,12],[],true);
    }
    if(ram)for(let i=0;i<6;i++)
      box(body,tag+'_fleece'+i,snow,[s*20,16,-25+i*10],[17,19+i%2*5,15],[0,0,s*16]);
    if(tiger||leopard)for(let i=0;i<4;i++)
      beam(head,tag+'_ruff'+i, i%2?belly:fur,[s*face*.38,4-i*4,9],[s*(face*.5+7-i),-3-i*6,0],8,8,true);
    if(deer)for(let i=0;i<5;i++)box(neck,tag+'_mane'+i,bark,[s*5,i*8,2+i*2.6],[11,12,18],[-25],true);
    if(rabbit||squirrel)box(body,tag+'_haunch',fur,[s*w*.4,-9,-z],[17,28,26],[-16]);
    if(mask)for(let i=0;i<3;i++)box(head,tag+'_fringe'+i,sand,[s*15,-3-i*3,8],[10+i*2,5,15],[0,0,s*24],true);
  }
  if(bear){
    beam(body,'bamboo',lime,[-24,-12,z+19],[29,26,z+22],7,7);
    for(let i=0;i<3;i++)beam(body,'bambooLeaf'+i,jade,[22,21,z+22],[34+i*4,39-i*8,z+17],6,3,true);
  }
  if(squirrel){
    box(body,'nut',bark,[0,1,z+16],[21,22,20],[0,24]);
    box(body,'cap',sand,[0,10,z+16],[23,7,23],[0,24]);
    beam(body,'stem',bark,[0,11,z+16],[4,18,z+16],4);
  }
  if(ram||tiger||leopard||mask)for(let k=0;k<3;k++)
    box(head,'blaze'+k,mark,[0,(leopard?13:16)-k*3,18],[5+4*k,3,5],[],true);
  if(bear){
    beam(head,'stem',bark,[0,15,2],[1,24,0],3);
    for(const s of sides)beam(head,'leaf_'+left(s),jade,[0,21,0],[s*11,27,0],6,4);
  }
  let parent=body;
  for(let k=0;k<links;k++){
    const bend=squirrel?[-35,-40,-23,-30,-22,-26][k]:links===1?22:mask?[-19,9,12,13,12][k]:leopard?[2,5,12,25,33][k]:[-10,12,7,-15,-20,-17][k];
    const tail=joint('tail_'+k,parent,k?[0,0,-12]:[0,5,-z-8],[squirrel?-bend:bend],(a,p)=>[3*a(.25*k)+3*p,6*a(.4*k)]);
    const width=squirrel?14+Math.sin(k*.55)*14:mask?24-k:links===1?17:leopard?16:11-k*.6;
    box(tail,'tuft',k===links-1?belly:k%2&&!squirrel?mark:fur,[0,0,-6],[width,width+1,17]);
    if(squirrel)box(tail,'streak',sand,[0,-width*.43,-6],[width*.62,7,17],[],true);
    parent=tail;
  }
  finish();
}


// Wings hinge at shoulder and wrist. Each primary feather follows the outer wing.
const sky=[
  ['sapphire_macaw','Vẹt Lam',navy,cyan,amber,glow],
  ['frost_puffin','Hải Âu Băng',ink,slate,snow,orange],
  ['dawn_flamingo','Hồng Hạc',pink,red,snow,gold],
  ['royal_peacock','Khổng Tước',cyan,jade,navy,lamp],
  ['citrine_hummingbird','Chim Ruồi',jade,orange,amber,glow],
  ['lunar_moth','Ngài Trăng',violet,plum,pink,glow],
  ['garnet_bat','Dơi Hồng Ngọc',slate,red,ink,lamp]
];
for(const [id,name,coat,trim,breast,iris] of sky){
  const {body,joint,box,beam,eyes,finish}=rig(id,name);
  const moth=id==='lunar_moth', bat=id==='garnet_bat', puff=id==='frost_puffin',
    macaw=id==='sapphire_macaw', flamingo=id==='dawn_flamingo', peacock=id==='royal_peacock', hum=id==='citrine_hummingbird';
  const [width,reach,torso,depth,sweep,flap]={
    sapphire_macaw:[34,49,56,34,12,32],frost_puffin:[41,16,37,51,3,18],
    dawn_flamingo:[30,32,53,25,31,15],royal_peacock:[36,23,53,38,40,9],
    citrine_hummingbird:[19,34,38,21,33,36],lunar_moth:[16,40,45,15,4,27],
    garnet_bat:[24,51,39,27,-10,36]
  }[id];
  box(body,'mantle',coat,[0,1,0],[width,depth,torso],[8]);
  box(body,'breast',breast,[0,-7,6],[width*.83,depth*.78,torso*.85],[8]);
  box(body,'rump',coat,[0,5,-23],[width*.8,21,20],[14]);
  for(let i=0;i<4;i++)box(body,'gorget'+i,hum?red:trim,[0,3-i*4,24-i],[width*.65-i*2,6,6],[-12],true);
  const rise=flamingo?59:peacock?33:puff?24:hum?9:0;
  const neck=joint('neck',body,[0,6,15],[],(a,p)=>[-8*p+4*a(),4*a()]);
  if(rise){
    beam(neck,'base',coat,[0,0,0],[0,rise*.52,flamingo?19:10],16,16);
    beam(neck,'nape',coat,[0,rise*.52,flamingo?19:10],[0,rise+5,flamingo?0:4],14,13);
    beam(neck,'stripe',breast,[0,rise*.52,flamingo?24:15],[0,rise+5,9],8,5);
  }
  const head=joint('head',neck,[0,rise+5,8],[],(a,p)=>[5*a(.2)-11*p,10*a(),4*a(.3)]);
  const w=moth?22:puff?38:bat?30:hum||flamingo?20:peacock?23:34;
  box(head,'cap',coat,[0,2,4],[w,hum||flamingo?19:26,26]);
  box(head,'face',puff||macaw?snow:breast,[0,-1,13],[w-2,19,12]);
  eyes(head,w*.29,2,19,bat||moth?9:6,iris);
  if(bat||moth){
    box(head,'muzzle',trim,[0,-6,19],[10,7,7]);
    for(const s of sides){
      if(bat){
        beam(head,'ear_'+left(s),ink,[s*11,11,1],[s*18,30,-5],11,10);
        beam(head,'ear_inner_'+left(s),red,[s*11,11,5],[s*18,27,0],6,4);
        box(head,'fang_'+left(s),bone,[s*4,-11,19],[3,8,3]);
      }else{
        beam(head,'feel_'+left(s),ink,[s*6,12,6],[s*19,29,13],2);
        box(head,'light_'+left(s),lamp,[s*19,29,13],[6,6,6],[0,0,35]);
        for(let i=0;i<4;i++)box(body,left(s)+'_fluff'+i,snow,[s*7,6-i*5,14],[9,9,12],[0,0,s*15],true);
      }
    }
  }else{
    const beak=hum?52:flamingo?21:puff?17:10;
    if(puff){
      box(head,'bill_plate',orange,[0,0,23],[23,19,12]);
      box(head,'bill_rim',amber,[0,0,29],[20,15,6]);
      box(head,'tip',red,[0,-2,34],[15,11,6]);
    }
    beam(head,'bill',hum?ink:orange,[0,-3,17],[0,-4,17+beak],hum?4:puff?15:11,hum?4:10);
    if(!hum){
      beam(head,'hook',flamingo||macaw?ink:gold,[0,-4,17+beak],[0,-12,19+beak],9,6);
      const jaw=joint('bill',head,[0,-7,16],[],(a,p)=>[2*a()+22*p]);
      box(jaw,'lower',gold,[0,-2,beak*.52],[9,5,beak+4]);
    }
    for(const s of sides){
      box(head,left(s)+'_mask',puff?snow:trim,[s*(w*.5-1),1,7],[5,12,16],[20]);
      box(head,left(s)+'_cheek',hum?red:breast,[s*(w*.5-2),-6,10],[7,7,13],[23]);
    }
    if(!puff&&!flamingo)for(let i=-2;i<=2;i++){
      beam(head,'tuft'+(i+2),i%2?coat:trim,[i*3,12,0],[i*5,peacock?29:20,-15+Math.abs(i)*3],4,4);
      if(peacock)box(head,'crown'+(i+2),gold,[i*5,29,-15+Math.abs(i)*3],[5,6,6]);
    }
  }
  for(const s of sides){
    const side=left(s), base=moth?39:hum?49:puff?-62:peacock?-32:bat?26:12;
    const wing=joint('wing_'+side,body,[s*(width*.5-4),6,5],[0,s*sweep,s*base],
      (a,p,t)=>[3*a(),s*6*p,s*(flap*(hum?2*Math.cos(t)*a():a())+(bat?-19:14)*p)]);
    const wrist=joint('wrist_'+side,wing,[s*reach,0,0],[0,s*12,-s*10],(a,p)=>[0,s*6*a(.4),s*18*a(.65)]);
    box(wing,'leading',coat,[s*reach*.5,0,0],[reach+7,11,22]);
    beam(wrist,'spar',trim,[0,0,0],[s*reach,-2,-6],7,8);
    if(bat||moth){
      // Bat membranes run between long finger rays. Moths have paired lobes and eyespots.
      for(let i=0;i<9;i++){
        const t=i/8,x=t*reach;
        const length=bat?46-19*t-8*Math.abs(Math.sin(t*2*Math.PI)):40+18*Math.sin(t*Math.PI);
        box(wing,'membrane'+i,bat?ink:violet,[s*x,0,-length*.42],[reach*.15,4,length+10]);
        box(wrist,'outer'+i,bat?slate:plum,[s*x,0,-length*(1-t*.58)*.36-3],[reach*.16,4,length*(1-t*.58)+14]);
        if(i%2===0)beam(wrist,'rib'+i,bat?red:pink,[0,2,0],[s*x,2,-length*(1-t*.58)*.72],3,3,true);
      }
      if(moth){
        beam(wing,'swallowtail',pink,[s*13,0,-28],[s*22,-15,-89],9);
        box(wing,'pearl',glow,[s*22,-15,-89],[8,8,10]);
      }else beam(wrist,'thumb',bone,[0,0,0],[s*6,7,12],4);
    }else for(let i=0;i<6;i++){
      const t=i/5, x=t*reach;
      const length=moth?48+12*Math.sin(t*Math.PI):bat?36-19*t:30-11*t;
      box(wing,'secondary'+i,i%2?trim:coat,[s*x,-1,-length*.45],[reach*.24,6,length+6],[0,s*7]);
      box(wing,'cover'+i,i%2?coat:breast,[s*x,3,-6],[reach*.24,6,20+i],[0,s*8],true);
      box(wrist,'primary'+i,i%2?coat:trim,[s*(x+4),-1-i*.25,-length*.4-6],[reach*.27,5,length+10],[0,-s*19]);
      box(wrist,'tip'+i,i%2?breast:iris,[s*(x+length*.13+4),-1-i*.25,-length*.88-6],[reach*.23,5.5,7],[0,-s*19],true);
    }
    if(bat||moth){
      for(let i=0;i<3;i++)beam(wing,'vein'+i,bat?ink:glow,[s*6,4,0],[s*(i+1)*reach*.28,2,-25],3,3,true);
      if(moth)for(let i=0;i<3;i++)
        box(wing,'ocellus'+i,[plum,glow,ink][i],[s*16,3+i*2,-29],[20-i*6,4,22-i*6],[0,38],true);
    }
    const len=flamingo?69:puff?23:peacock?27:12;
    if(moth||bat)continue;
    const foot=joint('foot_'+side,body,[s*7,-11,-6],[flamingo?0:18],(a,p)=>[9*a()+(flamingo&&s===1?69:15)*p]);
    beam(foot,'leg',flamingo?pink:trim,[0,0,0],[0,-len,-6],5);
    box(foot,'ankle',gold,[0,-len,-6],[8,6,9]);
    for(let k=-1;k<=1;k++)beam(foot,'toe'+(k+1),bat?bone:orange,[0,-len,-5],[k*4,-len-4,6],3,3,true);
  }
  const tail=joint('tail',body,[0,5,-24],[peacock?68:macaw?-18:12],(a,p)=>[9*a()+(peacock?19:10)*p,7*a(.5),0]);
  const n=peacock?6:macaw?4:moth||bat?0:2;
  for(let i=-n;i<=n;i++){
    const len=(peacock?100:macaw?77:bat||puff?10:31)-Math.abs(i)*3;
    const tip=[Math.sin(i*.19)*len,0,-Math.cos(i*.19)*len];
    beam(tail,'fan'+(i+n),i%2?coat:trim,[0,0,0],tip,peacock?16:9,5);
    if(peacock){
      box(tail,'rim'+(i+n),gold,tip,[13,6,14],[0,-i*11]);
      box(tail,'eye'+(i+n),navy,[tip[0],3,tip[2]],[9,4,11],[0,-i*11],true);
      box(tail,'gem'+(i+n),glow,[tip[0],5,tip[2]],[4,3,5],[0,-i*11],true);
    }
  }
  finish();
}


// Manta: the outer wing trails the shoulder and carries the luminous leading edge.
{
  const {body,joint,box,beam,eyes,finish}=rig('eclipse_ray','Cá Đuối Nhật Thực');
  const midnight='blue_terracotta';
  box(body,'disc',midnight,[0,0,0],[53,17,72]);
  box(body,'keel',ice,[0,-6,4],[46,12,64]);
  box(body,'brow',navy,[0,2,24],[62,17,31]);
  box(body,'mask',midnight,[0,1,37],[49,14,11]);
  box(body,'smile',ink,[0,-5,42],[23,3,3]);
  box(body,'lip',snow,[0,-8,38],[31,5,11]);
  eyes(body,17,4,42,8,glow);
  box(body,'umbra',ink,[0,9,0],[26,3,26],[0,45]);
  for(let i=0;i<8;i++){
    const a=Math.PI*i/4;
    box(body,'corona'+i,i===0?lamp:gold,[16*Math.sin(a),10.6,16*Math.cos(a)],[14,3,3],[0,45*i],true);
  }
  for(const s of sides){
    const side=left(s);
    const horn=joint('horn_'+side,body,[s*24,-2,32],[],(a,p)=>[8*a(.3)-19*p,s*9*p]);
    beam(horn,'curl',cyan,[0,0,0],[s*6,-2,17],11,12);
    beam(horn,'tip',ice,[s*6,-2,16],[s*3,6,27],8,9);
    beam(body,side+'_chevron',glow,[s*15,10,24],[s*27,7,15],4,3,true);
    const fin=joint('fin_'+side,body,[s*21,1,0],[0,0,s*7],(a,p)=>[3*a(),0,s*(22*a()+17*p)]);
    const tip=joint('tip_'+side,fin,[s*48,0,-6],[0,0,s*9],(a,p)=>[0,0,s*(18*a(.84)-12*p)]);
    for(let i=0;i<9;i++){
      const outer=i>=4, wing=outer?tip:fin;
      const x=s*((outer?i-4:i)*12+5);
      const front=35-5.7*i-(outer?2:0), back=-39+2.3*i;
      const z=(front+back)/2+(outer?6:0), chord=front-back;
      const depth=13-i*1.05;
      box(wing,'web'+i,i<4?navy:midnight,[x,0,z],[15,depth,chord],[0,s*6]);
      box(wing,'edge'+i,i===8?glow:cyan,[x,.3,z+chord*.5],[16,depth+1,10],[0,s*25]);
      if(i<7){
        box(wing,'ventral'+i,ice,[x,-depth*.42,z],[14,4,chord*.76],[0,s*7],true);
        box(wing,'star'+i,i%3===0?glow:ice,[x,depth*.5,z+5-i],[5,2,5],[0,45],true);
      }
    }
  }
  let parent=body;
  for(let i=0;i<8;i++){
    const tail=joint('tail_'+i,parent,[0,0,i?-14:-32],[i<3?-5:5],(a,p)=>[4*a(i*.47),8*a(i*.6)+2*p]);
    const width=10-i;
    box(tail,'spine',i===7?glow:midnight,[0,0,-7],[width,width,17]);
    if(i%2===0)box(tail,'band',gold,[0,0,-9],[width+1,width+1,3],[],true);
    parent=tail;
  }
  finish();
}

// Halfmoon betta. The rays of each half fan share one hinge at the caudal peduncle.
{
  const {body,joint,box,beam,eyes,finish}=rig('lotus_betta','Cá Xiêm Sen');
  const rose='magenta_concrete', blush='pink_wool';
  box(body,'flank',plum,[0,0,1],[24,32,48]);
  box(body,'belly',blush,[0,-10,6],[21,16,37]);
  const head=joint('head',body,[0,1,19],[],(a,p)=>[4*a(.3)-9*p,7*a()]);
  box(head,'cap',rose,[0,1,9],[28,29,25]);
  box(head,'chin',pink,[0,-7,15],[25,15,21]);
  box(head,'nose',blush,[0,-4,22],[16,8,10]);
  box(head,'lip',plum,[0,-4,27],[8,2,3]);
  eyes(head,9,6,22,8,gold);
  for(const s of sides){
    const side=left(s);
    box(head,side+'_gill',pink,[s*12,0,3],[6,21,12],[-19]);
    box(head,side+'_temple',ink,[s*13.6,6,17],[2,10,10]);
    box(head,side+'_fleck',lamp,[s*14.7,8,18],[1,4,4],[],true);
    for(let i=0;i<5;i++){
      box(body,side+'_scale'+i,i===0?gold:rose,[s*11.8,5-i,12-6*i],[2,9,6],[-28],true);
      box(body,side+'_glint'+i,blush,[s*12,10-i,12-6*i],[2,3,4],[-28],true);
    }
    const fin=joint('fin_'+side,body,[s*10,-3,16],[],(a,p)=>[11*a(.5),-s*(16*a()+25*p),0]);
    for(let i=0;i<4;i++){
      beam(fin,'frond'+i,i%2?rose:pink,[0,0,0],[s*(16-i*2),5-i*6,-18+i*2],5,7);
    }
    const silk=joint('silk_'+side,body,[s*6,-12,10],[],(a,p)=>[9*a(.9)-18*p,s*5*a()]);
    beam(silk,'ribbon',red,[0,0,0],[s*5,-20,-9],4);
    beam(silk,'tip',blush,[s*5,-19,-8],[s*6,-34,-24],3);
    const veil=joint(s>0?'dorsal':'ventral',body,[0,s*10,8],[],(a,p)=>[s*(5*a(.2)+9*p)]);
    for(let i=0;i<7;i++){
      const end=[0,s*(15+Math.sin(i*.55)*10),-19-6*i];
      beam(veil,'petal'+i,i%2?rose:plum,[0,-s*4,-4*i],end,5,9);
      box(veil,'rim'+i,pink,end,[5.5,6,9],[s*21],true);
    }
  }
  const tail=joint('tail_0',body,[0,0,-17],[],(a,p)=>[0,10*a(.25)-4*p]);
  box(tail,'taper',plum,[0,0,-7],[18,24,21]);
  const wrist=joint('tail_1',tail,[0,0,-14],[],(a,p)=>[0,12*a(.86)-8*p]);
  box(wrist,'root',rose,[0,0,-5],[13,16,17]);
  const fan=joint('fan',wrist,[0,0,-10],[],(a,p)=>[4*a(.4),10*a(1.4)-5*p]);
  for(const s of sides){
    const lobe=joint(s>0?'upper':'lower',fan,[0,0,0],[-s*6],(a,p)=>[s*(2*a(.7)+5*p)]);
    for(let i=0;i<8;i++){
      const angle=(6+i*10)*rad, length=56-1.25*i+3*(i%2);
      const at=d=>[s*(i%3-1)*.75,s*d*Math.sin(angle),-d*Math.cos(angle)];
      beam(lobe,'silk'+i,i%2?rose:plum,at(0),at(length),4,12);
      beam(lobe,'rose'+i,pink,at(length*.64),at(length),4.8,10,true);
      beam(lobe,'pearl'+i,i%3===0?snow:blush,at(length-4),at(length+1),5.6,10,true);
    }
  }
  finish();
}

// Angler: a recessed mouth sits behind the teeth, with a mobile lower jaw.
{
  const {body,joint,box,beam,eyes,finish}=rig('lantern_angler','Cá Đèn Lồng');
  const deep='blue_terracotta', teal='warped_planks';
  box(body,'barrel',deep,[0,1,0],[51,46,51]);
  box(body,'ridge',cyan,[0,14,-2],[39,28,38],[10]);
  box(body,'bib',teal,[0,-15,0],[44,23,43]);
  const head=joint('head',body,[0,0,12],[],(a,p)=>[-4*a(.4)-12*p,4*a()]);
  box(head,'forehead',deep,[0,10,10],[58,31,29]);
  box(head,'brow',cyan,[0,19,13],[51,20,25]);
  box(head,'throat',ink,[0,-6,17],[48,30,22]);
  box(head,'upper_lip',teal,[0,3,28],[46,7,10]);
  eyes(head,16,15,26,13,lamp);
  const jaw=joint('jaw',head,[0,-12,3],[6],(a,p,t)=>[3*a()+39*p*(1+Math.sin(t))*.65]);
  box(jaw,'chin',cyan,[0,-6,14],[48,11,32]);
  box(jaw,'tongue','red_terracotta',[0,-1,20],[30,5,16]);
  box(jaw,'lip',teal,[0,-3,29],[44,7,10]);
  for(const s of sides){
    const side=left(s);
    box(head,side+'_cheek',deep,[s*24,0,11],[14,34,28],[0,0,s*9]);
    box(head,side+'_gill',cyan,[s*29,3,12],[5,21,12],[18],true);
    box(head,side+'_gill_mark',teal,[s*31,3,11],[3,15,4],[18],true);
    beam(head,side+'_lip',cyan,[s*22,3,28],[s*21,-16,21],7,8);
    beam(head,side+'_ear',cyan,[s*17,20,9],[s*27,35,1],10,12);
    for(let i=0;i<4;i++){
      const x=s*(3+5*i);
      beam(head,side+'_fang'+i,bone,[x,2,31],[x-s,-5-(i%2)*4,32],2.7,3,i%2===0);
      beam(jaw,side+'_tooth'+i,bone,[x,0,28],[x-s,5+(i%2)*3,27],2.3,3,i%2===1);
      box(body,side+'_dot'+i,i===0?lamp:glow,[s*25,10-i*3,10-9*i],[4,6-i,6-i],[],true);
    }
    const fin=joint('fin_'+side,body,[s*21,-4,0],[0,-s*27,0],(a,p)=>[12*a(),0,s*(16*a(.35)+19*p)]);
    for(let i=0;i<5;i++){
      const end=[s*(27-i*2),6-5*i,-2-i*5];
      beam(fin,'web'+i,i%2?teal:cyan,[0,0,0],end,6,7);
      box(fin,'tip'+i,glow,end,[5,5,6],[],true);
    }
  }
  const lure=joint('lure',head,[0,24,4],[],(a,p)=>[8*a(.65)+21*p,0,11*a(.2)]);
  const path=[[0,0,0],[0,20,2],[0,35,12],[0,41,26],[0,38,39],[0,29,45]];
  for(let i=1;i<path.length;i++)beam(lure,'arc'+i,teal,path[i-1],path[i],4.8);
  const bulb=joint('bulb',lure,path.at(-1),[],(a,p)=>[-14*a(1.2)-24*p,0,11*a(.7)]);
  box(bulb,'cap',gold,[0,0,0],[9,8,9]);
  box(bulb,'lantern',lamp,[0,-8,0],[14,14,14],[0,45]);
  box(bulb,'spark',snow,[0,-15,0],[7,5,7],[],true);
  let parent=body;
  for(let i=0;i<3;i++){
    const tail=joint('tail_'+i,parent,[0,0,i?-11:-21],[],a=>[0,10*a(.59*i)]);
    box(tail,'taper',i===2?teal:deep,[0,0,-5],[38-12*i,34-9*i,16]);
    parent=tail;
  }
  const fan=joint('fan',parent,[0,0,-11],[],a=>[0,16*a(1.7)]);
  for(let i=-3;i<=3;i++){
    const tip=[0,i*6,-21+Math.abs(i)*1.7];
    beam(fan,'fin'+(i+3),i%2?teal:cyan,[0,0,0],tip,6,9);
    box(fan,'edge'+(i+3),glow,tip,[7,7,5],[],true);
  }
  finish();
}

// Swimming rigs use a lateral tail wave for fish and vertical flukes for cetaceans.
const water=[
  ['aurora_orca','Cá Voi Sát Thủ',ink,snow,cyan],
  ['glacier_narwhal','Kỳ Lân Biển',ice,snow,gold],
  ['coral_axolotl','Kỳ Giông San Hô',pink,snow,red],
  ['sawtooth_shark','Cá Mập Cưa',slate,silver,ice],
];
for(const [id,name,skin,belly,accent] of water){
  const {body,joint,box,beam,eyes,finish}=rig(id,name);
  const orca=id==='aurora_orca',horn=id==='glacier_narwhal',ax=id==='coral_axolotl',
    saw=id==='sawtooth_shark';
  const whale=orca||horn;
  const [width,height,length,span,tailBeat]={
    aurora_orca:[49,44,72,39,10],glacier_narwhal:[39,36,69,26,7],
    coral_axolotl:[35,23,55,0,7], sawtooth_shark:[33,25,74,41,11]
  }[id];
  box(body,'core',skin,[0,0,0],[width,height,length]);
  box(body,'abdomen',belly,[0,-height*.38,2],[width*.91,height*.38,length*.9]);
  box(body,'shoulder',skin,[0,.3,17],[width+3,height+1,29],[4]);
  const head=joint('head',body,[0,0,23],[],(a,p)=>[-10*p+3*a(),5*a(.2)]);
  const hw=ax?51:width*.93, hh=ax?27:height*.95;
  box(head,'skull',skin,[0,1,12],[hw,hh,33]);
  box(head,'snout',skin,[0,0,27],[hw*.88,hh*.67,16]);
  if(orca||horn){
    box(head,'melon',skin,[0,hh*.22,21],[hw*.94,hh*.59,26],[16]);
    box(head,'blowhole',slate,[0,hh*.52,10],[8,3,5],[],true);
  }
  if(saw){
    for(const s of sides){
      box(head,left(s)+'_socket',skin,[s*hw*.32,hh*.42,17],[11,10,18]);
      box(head,left(s)+'_top_eye',glow,[s*hw*.34,hh*.54,22],[8,6,9]);
      box(head,left(s)+'_top_pupil',ink,[s*hw*.34,hh*.59,25],[4,6,5],[],true);
    }
  }
  const jaw=joint('jaw',head,[0,-hh*.25,6],[],(a,p)=>[1.5*a()+(ax?8:18)*p]);
  box(jaw,'mandible',belly,[0,-4,13],[hw*.9,9,33]);
  box(jaw,'mouth',ink,[0,0,16],[hw*.84,3,29]);
  if(!saw)eyes(head,hw*.31,hh*.18,34,ax?9:7,glow);
  for(const s of sides){
    const side=left(s);
    box(head,side+'_cheek',orca?snow:accent,[s*hw*.47,1,14],[5,hh*.33,16],[10],true);
    box(head,side+'_nostril',ink,[s*4,1,35.4],[2,2,2],[],true);
    for(let i=0;i<5;i++){
      box(body,side+'_pattern'+i,i%2?belly:accent,[s*width*.49,Math.sin(i)*height*.2,6-i*7],[3,5,5],[0,0,30],true);
      if(saw){
        const x=s*(i+.4)*hw*.075;
        box(head,side+'_upper'+i,bone,[x,-hh*.32,33],[2,7+i%2*3,3],[8],true);
        box(jaw,side+'_lower'+i,bone,[x,3,27],[2,7+i%2*3,3],[-8],true);
      }
    }
    if(orca){
      box(head,side+'_patch',snow,[s*hw*.49,6,10],[6,13,26],[-19]);
      beam(body,side+'_saddle',silver,[s*17,16,0],[s*18,14,-32],9,10,true);
    }
    if(ax)box(head,side+'_blush',red,[s*18,-2,34],[8,3,4],[],true);
    if(saw)for(let k=0;k<5;k++)box(body,side+'_gill'+k,ink,[s*width*.49,3,21-k*4],[4,14,2],[-25],true);
    if(ax){
      const gill=joint('gills_'+side,head,[s*21,3,6],[],(a,p)=>[0,s*7*a(),s*12*a()]);
      for(let j=-1;j<=1;j++){
        const tip=[s*(19-Math.abs(j)*3),j*15+5,-7];
        beam(gill,'stalk'+(j+1),red,[0,0,0],tip,6,6);
        for(let k=1;k<=3;k++){
          const [x,y,z]=tip.map(n=>n*k/3);
          beam(gill,'frill'+(j+1)+'_'+k,pink,[x,y,z],[x+s*3,y+5,z-4],3,3,true);
        }
      }
      for(const z of [-19,18]){
        const leg=joint('leg_'+side+'_'+(z+19),body,[s*15,-6,z],[],(a,p)=>[s*17*a(),0,-s*8*p]);
        beam(leg,'arm',pink,[0,0,0],[s*15,-11,4],8,8);
        for(let t=-1;t<=1;t++)beam(leg,'digit'+(t+1),snow,[s*15,-11,4],[s*(21+t),-14,6+t*5],3);
      }
    }else{
      const spread=orca?36:19;
      const fin=joint('fin_'+side,body,[s*(width/2-5),-height*.18,11],[0,s*22,-s*spread],(a,p)=>[5*a(),s*7*p,s*(15)*a()]);
      beam(fin,'rib',skin,[0,0,0],[s*span,0,0],7,7);
      for(let i=0;i<7;i++){
        const x=s*i*span/6, l=25*(1-i*.11);
        box(fin,'ray'+i,skin,[x,-i*.19,-l*.43],[span*.21,6,l+4],[0,0,0]);
        box(fin,'rim'+i,i%2?accent:belly,[x,-i*.19,-l*.88],[span*.2,6.6,6],[],true);
      }
    }
  }
  if(horn||saw){
    for(let i=0;i<7;i++){
      const r=(horn?10:12)-i;
      box(head,'horn'+i,horn&&i%2?gold:bone,[0,horn?10+i*2:1,31+i*8],[r,r,11],[horn?-14:0,0,i*15]);
      if(saw)for(const s of sides)beam(head,left(s)+'_saw'+i,bone,[0,1,31+i*8],[s*(13-i),1,34+i*8],3);
    }
  }else if(!ax){
    for(let k=0;k<6;k++){
      const y=orca?50-k*7:32-k*5;
      beam(body,'dorsal'+k,skin,[0,height*.4,11-k*6],[0,height*.4+y,-5-k*6],7,8);
    }
  }
  let parent=body;
  const count=6;
  for(let k=0;k<count;k++){
    // Each local hinge contributes only the change in bend along the spine.
    const b=joint('tail_'+k,parent,k?[0,0,-11]:[0,0,-length*.5+7],[],(a,p,t)=>{
      const phase=.52*k;
      // A second harmonic delays the tip without a constant sideways bias.
      const delayed=a(Math.PI/2)*(1+2*Math.cos(t))*.5;
      const bend=tailBeat*(a()*Math.cos(phase)-delayed*Math.sin(phase))+3*p;
      return whale?[bend,0]:[1.5*a(),bend];
    });
    const d=1-.82*(k/count)**1.16;
    box(b,'back',skin,[0,0,-5.5],[width*d,height*d,16]);
    box(b,'stripe',belly,[0,-height*d*.39,-5.5],[width*d*.8,height*d*.42,16.5]);
    parent=b;
  }
  const fan=joint('fan',parent,[0,0,-10],[],(a,p)=>whale?[12*a(2.2),0]:[0,11*a(2.2)]);
  if(ax)for(let i=0;i<count;i++)box('tail_'+i,'crest',red,[0,10-i,-6],[5,12-i,16],[],true);
  for(let i=-4;i<=4;i++){
    const a=i*(ax?.11:.22),len=ax?30:saw?36-i*4:25+Math.abs(i)*3;
    const tip=[whale?Math.sin(a)*len:0,whale?0:Math.sin(a)*len,-Math.cos(a)*len];
    beam(fan,'fin'+(i+4),skin,[0,0,0],tip,whale?10:5,whale?5:10);
    box(fan,'edge'+(i+4),i%2?accent:belly,tip,[whale?9:6,whale?6:9,7],[],true);
  }
  finish();
}

// Winter event. The courier waddles and salutes. The stag rears and opens its wings.
{
  const {body,joint,box,beam,eyes,finish}=rig('snow_postman','Chim Cánh Cụt Đưa Thư');
  box(body,'coat',navy,[0,-6,0],[46,49,38]);
  box(body,'belly',snow,[0,-8,14],[36,42,17],[-6]);
  box(body,'scarf',red,[0,16,1],[49,10,42]);
  const scarf=joint('scarf',body,[-19,14,-14],[],a=>[25*a(),6*a()]);
  for(let k=0;k<5;k++)box(scarf,'knit'+k,k%2?bone:red,[0,-3-k*6,-3-k*5],[10,9,9],[-25]);
  const head=joint('head',body,[0,18,0],[],(a,p)=>[5*a()-14*p,14*a(),-13*p]);
  box(head,'hood',navy,[0,13,0],[43,32,36]);
  box(head,'bill',orange,[0,8,21],[14,7,12]);
  for(const s of sides){
    box(head,left(s)+'_face',snow,[s*9,12,14],[19,24,11],[0,0,s*9]);
    const wing=joint('flipper_'+left(s),body,[s*19,9,0],[],(a,p,t)=>[16*s*a(),0,s*(18+(s>0?104+20*Math.sin(t*3):14)*p)]);
    beam(wing,'sleeve',navy,[0,0,0],[s*8,-31,-3],12,15);
    box(wing,'tip',cyan,[s*8,-30,-3],[11,9,13]);
    const foot=joint('foot_'+left(s),body,[s*11,-28,0],[],a=>[s*25*a()]);
    box(foot,'web',orange,[0,-5,7],[18,8,26]);
    for(let k=-1;k<=1;k++)box(foot,'toe'+(k+1),amber,[5*k,-5,20],[5,6,6],[],true);
  }
  eyes(head,10,13,20,7,cyan);
  box(head,'brim',snow,[0,28,0],[48,8,39]);
  for(let k=0;k<4;k++)box(head,'hat'+k,red,[k*k,34+5*k,0],[39-8*k,10,32-6*k],[0,0,-9*k]);
  box(head,'pompom',snow,[19,47,0],[14,14,14]);
  box(body,'parcel',bark,[0,-4,-24],[30,31,20]);
  for(const s of sides)box(body,left(s)+'_ribbon',red,[0,-4,-34],s>0?[7,32,3]:[31,7,3],[],true);
  box(body,'bell',gold,[0,10,22],[9,11,7],[0,0,45]);
  finish();
}
{
  const {body,joint,box,beam,eyes,finish}=rig('winter_monarch','Tuần Lộc Thiên Quang');
  box(body,'ribs',snow,[0,0,0],[39,40,94]);
  box(body,'saddle',red,[0,17,-7],[44,13,48]);
  box(body,'blanket',jade,[0,13,-7],[46,12,55]);
  box(body,'chest',bone,[0,4,36],[44,47,28],[-15]);
  const neck=joint('neck',body,[0,10,37],[-15],(a,p)=>[9*a()+30*p,5*a()]);
  beam(neck,'mane',snow,[0,0,0],[0,45,25],29,28);
  beam(neck,'ruff',bone,[0,0,8],[0,35,36],25,21);
  box(neck,'collar',red,[0,22,18],[36,12,43],[30]);
  const head=joint('head',neck,[0,44,25],[14],(a,p)=>[6*a()-18*p,11*a()]);
  box(head,'mask',snow,[0,4,6],[33,33,36]);
  box(head,'muzzle',bone,[0,-5,29],[24,17,23]);
  box(head,'ruby','redstone_block',[0,-1,41],[14,11,9]);
  eyes(head,10,7,24,7,jade);
  box(head,'diadem',gold,[0,19,7],[37,8,34]);
  box(head,'jewel',jade,[0,21,25],[11,13,8],[0,0,45]);
  for(let k=-2;k<=2;k++)box(head,'crown'+(k+2),gold,[k*7,25+3*(2-Math.abs(k)),21],[5,14,6],[0,0,-k*9]);
  const tail=joint('tail',body,[0,10,-40],[],a=>[9*a(),16*a()]);
  for(let k=-2;k<=2;k++)beam(tail,'lock'+(k+2),k%2?ice:snow,[k*3,0,0],[k*6,-22,-31+Math.abs(k)*6],9);
  for(const s of sides){
    const tag=left(s);
    beam(head,tag+'_ear',bone,[s*12,9,0],[s*36,17,-8],11,8);
    const points=[[11,15,0],[19,36,-14],[38,49,-18],[50,70,-25],[51,82,-30]];
    for(let k=1;k<5;k++){
      const mirror=([x,y,z])=>[s*x,y,z],end=mirror(points[k]);
      beam(head,tag+'_antler'+k,gold,mirror(points[k-1]),end,10-k);
      const tip=[end[0]-s*(6+k),end[1]+12,end[2]+9];
      beam(head,tag+'_prong'+k,gold,end,tip,6);
      box(head,tag+'_light'+k,k%2?lamp:glow,tip,[7,10,7],[0,0,35],true);
    }
    for(let i=0;i<5;i++){
      box(neck,tag+'_mane'+i,ice,[s*10,9*i,5*i-10],[13,15,19],[-25],true);
      box(body,tag+'_braid'+i,gold,[s*22,10,-28+11*i],[5,8,9],[0,0,s*11],true);
    }
    for(const front of [true,false]){
      const leg=joint((front?'fore_':'hind_')+tag,body,[s*14,-9,front?34:-33],[],(a,p)=>[(front?1:-1)*s*27*a()+(front?-28:27)*p]);
      const k=front?-8:9;
      beam(leg,'thigh',snow,[0,0,0],[0,-28,k],16,19);
      const shin=joint('shin_'+leg,leg,[0,-28,k],[],(a,p)=>[s*(front?-12:12)*a(.4)+(front?61:0)*p]);
      beam(shin,'calf',bone,[0,0,0],[0,-25,-k],11);
      box(shin,'cuff',red,[0,-19,-k*.8],[14,9,15]);
      box(shin,'boot',gold,[0,-24,-k],[16,6,16]);
      box(shin,'hoof',slate,[0,-30,3-k],[15,10,19]);
      for(const d of sides)box(shin,'toe_'+left(d),ink,[d*4,-32,10-k],[7,7,9],[],true);
    }
    const wing=joint('wing_'+tag,body,[s*14,14,16],[0,s*16,s*24],(a,p)=>[0,0,s*(26*a()+35*p)]);
    beam(wing,'arm',gold,[0,0,0],[s*75,14,-22],9);
    for(let i=0;i<10;i++){
      const start=[s*(5+i*7.5),1+i*1.4,-1-i*2.3],end=[s*(16+i*9),-4+i*1.9,-64-i*1.4];
      beam(wing,'quill'+i,i%2?ice:snow,start,end,13,7);
      beam(wing,'cover'+i,i%2?snow:bone,start,[end[0]-s*6,end[1]+5,end[2]+22],13,9,true);
      box(wing,'gilt'+i,gold,end,[11,8,9],[0,-s*20],true);
    }
    beam(body,tag+'_chain',gold,[s*18,13,44],[0,-4,52],4);
  }
  box(body,'star',lamp,[0,-4,53],[15,15,9],[0,0,45]);
  finish();
}
