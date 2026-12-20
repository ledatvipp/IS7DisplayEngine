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

function rig(id,displayName){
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
      if(!root&&!motions.has(b.id))continue;
      const keys=Array.from({length:25},(_,i)=>{
        const t=Math.PI*2*i/24, pulse=Math.sin(t/2)**4;
        const wave=(phase=0)=>strength*(Math.sin(t-phase)+Math.sin(phase));
        const value=root?[0,(action?6*pulse:2.6*Math.sin(t)),0].map(n=>n/100):
          new Quaternion(...b.rotation).multiply(rotate(...motions.get(b.id)(wave,action?pulse:0,t))).normalize().toArray();
        return {t:durationSeconds*i/24,value};
      });
      tracks.push({bone:b.id,channel:root?'TRANSLATION':'ROTATION',keys});
    }
    return {schemaVersion:1,id:'is7mc:'+id+'_'+label,durationSeconds,loop:!action,tracks,events:[]};
  }
  function finish(){
    const clips=[clip('idle',3.6,.32),clip('glide',2.4,1),clip('roar',1.8,.56)];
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
  const body=joint('body',root,[0,60,0],[],(w,p)=>[2*w()-6*p,0,2*w(.5)]);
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
  const short=rabbit||bear||squirrel, z=short?16:23, w=36*build, h=deer?15:0;
  box(body,'ribs',fur,[0,0,0],[w,34*build,z*2+15]);
  box(body,'rump',fur,[0,-1,-z],[w+2,33,23],[7]);
  box(body,'chest',fur,[0,1,z],[w+1,37,22],[-7]);
  box(body,'bib',belly,[0,-3,z+10],[w*.67,29,10],[-10]);
  box(body,'belly',belly,[0,-14,1],[w*.78,11,z*2+6]);
  const neck=joint('neck',body,[0,9,z+3],[],(a,p)=>[3*a()-9*p,4*a(),0]);
  beam(neck,'ruff',fur,[0,0,0],[0,12+h,9],w*.8,23);
  beam(neck,'throat',belly,[0,-4,9],[0,9+h,16],w*.57,11);
  const head=joint('head',neck,[0,14+h,11],[],(a,p)=>[4*a(.4)-8*p,9*a(.6),3*a()]);
  box(head,'cranium',fur,[0,2,5],[39,31,30]);
  box(head,'chin',belly,[0,-10,9],[32,9,24]);
  const snout=deer||ram?14:short?6:10;
  box(head,'muzzle',belly,[0,-5,18+snout/2],[20,11,snout+4]);
  box(head,'nose',rabbit?pink:ink,[0,-2,20+snout],[9,6,4]);
  box(head,'nose_glint',silver,[1,-1,22.1+snout],[4,1,1],[],true);
  const jaw=joint('jaw',head,[0,-9,13],[],(a,p)=>[3+2*a()+22*p]);
  box(jaw,'lip',mark,[0,-1,6+snout/2],[16,5,10+snout]);
  box(jaw,'tongue',pink,[0,1,9+snout/2],[11,2,6+snout],[],true);
  eyes(head,11,4,21,6,iris);
  for(const s of sides){
    const tag=left(s), ear=joint('ear_'+tag,head,[s*13,14,0],[],(a,p)=>[6*a(.5),0,s*(6*a()+14*p)]);
    const height=rabbit?37:bear?9:deer?13:14;
    const tip=[s*(deer?17:5),height,-5];
    beam(ear,'outer',bear?ink:fur,[0,0,0],tip,12,10);
    beam(ear,'inner',rabbit?pink:mark,[0,1,4],[tip[0],height-2,0],7,4,'detail');
    box(ear,'tuft',bear||mask?ink:fur,tip,[9,6,8],[0,0,s*-15]);
    box(head,tag+'_cheek',belly,[s*16,-6,14],[10,10,13],[0,s*18,s*10]);
    box(head,tag+'_brow',bear?ink:mark,[s*12,10,19],[13,4,5],[0,0,s*12]);
    if(mask||bear)box(head,tag+'_mask',ink,[s*11,4,19],[17,14,3.7],[0,0,s*18]);
    if(rabbit||squirrel)box(head,tag+'_incisor',bone,[s*2,-10,21+snout],[3.6,6,3]);
    else if(!bear&&!deer&&!ram)box(head,tag+'_fang',bone,[s*7,-11,17+snout],[3,8,3]);
    if(tiger||leopard||mask||squirrel||rabbit)for(let k=0;k<3;k++)
      beam(head,tag+'_whisker'+k,bone,[s*10,-4-k*2,18+snout/2],[s*27,1-k*6,15],.9,.9,true);
    if(deer){
      const points=[[9,12,-5],[12,28,-10],[23,40,-13],[28,54,-19]];
      for(let k=1;k<4;k++){
        const [x,y,z]=points[k], [a,b,c]=points[k-1];
        beam(head,tag+'_antler'+k,k===3?gold:sand,[s*a,b,c],[s*x,y,z],7-k);
        beam(head,tag+'_tine'+k,gold,[s*x,y-1,z],[s*(x-5),y+10,z+4],4);
      }
      for(let k=0;k<4;k++)box(head,tag+'_freckle'+k,bone,[s*19.4,8-k*4,10-k*4],[2,3,3],[],true);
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
      const stride=(front?1:-1)*s;
      const leg=joint((front?'fore_':'hind_')+tag,body,[s*w*.36,-6,front?z:-z],[],
        (a,p)=>[stride*(short?14:23)*a()+(front?-20:10)*p]);
      const shade=bear||mask?mark:fur, knee=front?-4:5;
      const end=deer?-38:short?-27:-32;
      beam(leg,'thigh',shade,[0,2,0],[0,-16,knee],15,17);
      beam(leg,'shin',shade,[0,-15,knee],[0,end,0],11,11);
      box(leg,'band',gold,[0,end+4,1],[12,4,13]);
      box(leg,'paw',deer||ram?ink:belly,[0,end,3],[14,8,rabbit&&!front?25:17]);
      for(let k=-1;k<=1;k++)box(leg,'claw'+(k+1),deer||ram?slate:bone,[k*4,end-1,rabbit&&!front?16:11],[3,5,5],[13],true);
    }
  }
  if(ram||tiger||leopard||mask)for(let k=0;k<3;k++)
    box(head,'blaze'+k,mark,[0,16-k*3,18],[5+4*k,3,5],[],true);
  if(squirrel||rabbit||bear){
    beam(head,'stem',bark,[0,15,2],[1,24,0],3);
    for(const s of sides)beam(head,'leaf_'+left(s),jade,[0,21,0],[s*11,27,0],6,4);
  }
  let parent=body;
  for(let k=0;k<links;k++){
    const bend=squirrel?[-65,-30,-20,-25,-35,-30][k]:links===1?-45:[-10,12,7,-15,-20,-17][k];
    const tail=joint('tail_'+k,parent,k?[0,0,-12]:[0,5,-z-8],[squirrel?-bend:bend],(a,p)=>[3*a(.25*k)+3*p,6*a(.4*k)]);
    const width=squirrel?14+Math.sin(k*.55)*14:mask?19-k:links===1?17:11-k*.6;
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
  const width=moth?16:puff?41:32, reach=moth?35:puff?22:hum?28:39;
  box(body,'mantle',coat,[0,1,0],[width,29,53],[8]);
  box(body,'breast',breast,[0,-7,6],[width*.83,22,44],[8]);
  box(body,'rump',coat,[0,5,-23],[width*.8,21,20],[14]);
  for(let i=0;i<4;i++)box(body,'gorget'+i,hum?red:trim,[0,3-i*4,24-i],[width*.65-i*2,6,6],[-12],true);
  const rise=flamingo?38:peacock?20:0;
  const neck=joint('neck',body,[0,6,15],[],(a,p)=>[-8*p+4*a(),4*a()]);
  if(rise){
    beam(neck,'base',coat,[0,0,0],[0,rise*.52,10],16,16);
    beam(neck,'nape',coat,[0,rise*.52,10],[0,rise+5,4],14,13);
    beam(neck,'stripe',breast,[0,rise*.52,15],[0,rise+5,9],8,5);
  }
  const head=joint('head',neck,[0,rise+5,8],[],(a,p)=>[5*a(.2)-11*p,10*a(),4*a(.3)]);
  const w=moth?24:puff||bat?36:31;
  box(head,'cap',coat,[0,2,4],[w,26,26]);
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
    const beak=hum?40:flamingo?21:puff?13:10;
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
    const side=left(s), base=moth?29:hum?34:puff?-25:12;
    const wing=joint('wing_'+side,body,[s*(width*.5-4),6,5],[0,s*(hum?30:11),s*base],
      (a,p,t)=>[3*a(),s*6*p,s*((hum?32:24)*a()+14*p)]);
    const wrist=joint('wrist_'+side,wing,[s*reach,0,0],[0,s*12,-s*10],(a,p)=>[0,s*6*a(.4),s*18*a(.65)]);
    box(wing,'leading',coat,[s*reach*.5,0,0],[reach+7,11,22]);
    beam(wrist,'spar',trim,[0,0,0],[s*reach,-2,-6],7,8);
    for(let i=0;i<6;i++){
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
    const len=flamingo?48:12;
    const foot=joint('foot_'+side,body,[s*7,-11,-6],[18],(a,p)=>[9*a()+15*p]);
    beam(foot,'leg',flamingo?pink:trim,[0,0,0],[0,-len,-6],5);
    box(foot,'ankle',gold,[0,-len,-6],[8,6,9]);
    for(let k=-1;k<=1;k++)beam(foot,'toe'+(k+1),bat?bone:orange,[0,-len,-5],[k*4,-len-4,6],3,3,true);
  }
  const tail=joint('tail',body,[0,5,-24],[peacock?61:12],(a,p)=>[9*a()+10*p,7*a(.5),0]);
  const n=peacock?6:2;
  for(let i=-n;i<=n;i++){
    const len=(peacock?82:macaw||moth?54:31)-Math.abs(i)*3;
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


// Swimming rigs use a lateral tail wave for fish and vertical flukes for cetaceans.
const water=[
  ['aurora_orca','Cá Voi Sát Thủ',ink,snow,cyan],
  ['glacier_narwhal','Kỳ Lân Biển',ice,snow,gold],
  ['coral_axolotl','Kỳ Giông San Hô',pink,snow,red],
  ['eclipse_ray','Cá Đuối Nhật Thực',navy,cyan,glow],
  ['sawtooth_shark','Cá Mập Cưa',slate,silver,ice],
  ['lotus_betta','Cá Xiêm Sen',plum,pink,red],
  ['lantern_angler','Cá Đèn Lồng',cyan,navy,lamp]
];
for(const [id,name,skin,belly,accent] of water){
  const {body,joint,box,beam,eyes,finish}=rig(id,name);
  const orca=id==='aurora_orca',horn=id==='glacier_narwhal',ax=id==='coral_axolotl',
    ray=id==='eclipse_ray',saw=id==='sawtooth_shark',betta=id==='lotus_betta',angler=id==='lantern_angler';
  const whale=orca||horn, width=angler?62:betta?24:ray?60:41, height=ray?13:ax?24:betta||angler?49:35;
  box(body,'core',skin,[0,0,0],[width,height,58]);
  box(body,'abdomen',belly,[0,-height*.38,2],[width*.91,height*.38,51]);
  box(body,'shoulder',skin,[0,.3,17],[width+3,height+1,29],[4]);
  const head=joint('head',body,[0,0,23],[],(a,p)=>[-10*p+3*a(),5*a(.2)]);
  const hw=ax?51:width*.93, hh=ax?27:height*.95;
  box(head,'skull',skin,[0,1,12],[hw,hh,33]);
  box(head,'snout',skin,[0,0,27],[hw*.88,hh*.67,16]);
  const jaw=joint('jaw',head,[0,-hh*.25,6],[],(a,p)=>[1.5*a()+(angler?36:ax?8:18)*p]);
  box(jaw,'mandible',belly,[0,-4,13],[hw*.9,9,33]);
  box(jaw,'mouth',ink,[0,0,16],[hw*.84,3,29]);
  eyes(head,hw*.31,hh*.18,34,ray?5:angler?10:7,angler?lamp:glow);
  for(const s of sides){
    const side=left(s);
    box(head,side+'_cheek',orca?snow:accent,[s*hw*.47,1,14],[5,hh*.33,16],[10],true);
    box(head,side+'_nostril',ink,[s*4,1,35.4],[2,2,2],[],true);
    for(let i=0;i<5;i++){
      box(body,side+'_pattern'+i,i%2?belly:accent,[s*width*.49,Math.sin(i)*height*.2,6-i*7],[3,5,5],[0,0,30],true);
      if(saw||angler){
        const x=s*(i+.4)*hw*.075;
        box(head,side+'_upper'+i,bone,[x,-hh*.32,33],[2,7+i%2*3,3],[8],true);
        box(jaw,side+'_lower'+i,bone,[x,3,27],[2,7+i%2*3,3],[-8],true);
      }
    }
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
      const span=ray?60:betta?22:32;
      const fin=joint('fin_'+side,body,[s*(width/2-5),-height*.18,11],[0,s*22,-s*(ray?8:33)],(a,p)=>[5*a(),s*7*p,s*22*a()]);
      beam(fin,'rib',skin,[0,0,0],[s*span,0,0],7,7);
      for(let i=0;i<7;i++){
        const x=s*i*span/6, l=(ray?58:betta?38:25)*(1-i*.11);
        box(fin,'ray'+i,betta&&i%2?accent:skin,[x,-i*.19,-l*.43],[span*.21,6,l+4],[0,0,0]);
        box(fin,'rim'+i,i%2?accent:belly,[x,-i*.19,-l*.88],[span*.2,6.6,6],[],true);
      }
    }
  }
  if(angler){
    const lure=joint('lure',head,[0,hh*.41,7],[],(a,p)=>[8*a(),0,12*a(.3)]);
    beam(lure,'base',navy,[0,0,0],[0,19,8],4);
    beam(lure,'hook',cyan,[0,19,8],[0,21,34],4);
    beam(lure,'line',navy,[0,21,34],[0,10,42],3);
    box(lure,'bulb',lamp,[0,7,42],[12,13,12],[0,45]);
  }else if(horn||saw){
    for(let i=0;i<7;i++){
      const r=(horn?10:12)-i;
      box(head,'horn'+i,horn&&i%2?gold:bone,[0,horn?10+i*2:1,31+i*8],[r,r,11],[horn?-14:0,0,i*15]);
      if(saw)for(const s of sides)beam(head,left(s)+'_saw'+i,bone,[0,1,31+i*8],[s*(13-i),1,34+i*8],3);
    }
  }else if(!ray&&!ax){
    for(let k=0;k<6;k++){
      const y=betta?17+k*2:34-k*5;
      beam(body,'dorsal'+k,betta&&k%2?accent:skin,[0,height*.4,11-k*6],[0,height*.4+y,-5-k*6],7,8);
      if(betta)beam(body,'ventral'+k,k%2?accent:belly,[0,-17,11-k*6],[0,-35,-22-k*6],6,8);
    }
  }
  let parent=body;
  const count=ray?8:5;
  for(let k=0;k<count;k++){
    const b=joint('tail_'+k,parent,k?[0,0,-11]:[0,0,-25],[],(a,p)=>whale?[8*a(.55*k)+4*p,0]:[2*a(),9*a(.55*k)+4*p]);
    const d=ray?10-k:1-k*.18;
    box(b,'back',skin,[0,0,-5.5],[ray?d:width*d,ray?d:height*d,16]);
    box(b,'stripe',belly,[0,-(ray?d:height*d)*.39,-5.5],[ray?d*.7:width*d*.8,ray?d*.4:height*d*.42,16.5]);
    parent=b;
  }
  const fan=joint('fan',parent,[0,0,-10],[],(a,p)=>whale?[12*a(2.2),0]:[0,11*a(2.2)]);
  if(ray)beam(fan,'barb',glow,[0,0,0],[0,4,-16],3);
  else for(let i=-4;i<=4;i++){
    const a=i*.22,len=betta?43:ax?23:25+Math.abs(i)*3;
    const tip=[whale?Math.sin(a)*len:0,whale?0:Math.sin(a)*len,-Math.cos(a)*len];
    beam(fan,'fin'+(i+4),betta&&i%2?pink:skin,[0,0,0],tip,whale?10:5,whale?5:10);
    box(fan,'edge'+(i+4),i%2?accent:belly,tip,[whale?9:6,whale?6:9,7],[],true);
  }
  finish();
}
