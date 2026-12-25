from pathlib import Path
from math import sin, cos, pi, sqrt, radians
import json, zipfile, sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from tutien_sculpt import beasts, regalia

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets/tutien'
V4_DIR = Path(r'C:\Users\hp\IdeaProjects\Skyblock\LeDatHPet-Platform\tools\ldpet-v4\models')
OUT.mkdir(parents=True, exist_ok=True)
# Each relic grows out of its carrier bone in local block coordinates.
BEASTS = [
    ('thunder_roc', 'Phong Lôi Ưng'),
    ('jade_snow_fox', 'Bạch Ngọc Hồ'),
    ('frost_wolf', 'Huyền Băng Lang'),
    ('scorpion_guardian', 'Sa Mạc Hạt'),
    ('ink_koi', 'Thủy Mặc Ngư'),
    ('abyssal_serpent', 'Cửu U Xà'),
    ('star_owl', 'Tinh Hà Điểu'),
    ('dragon_steed', 'Long Lân Câu'),
    ('immortal_crane', 'Thiên Môn Hạc'),
    ('ember_phoenix_chick', 'Tiểu Phượng'),
    ('celestial_qilin', 'Kỳ Lân Ấu'),
    ('amethyst_mirage_fox', 'Huyễn Hồ'),
    ('jade_dragon', 'Thanh Long Ấu'),
    ('phoenix_raptor', 'Chu Tước Ấu'),
    ('divine_beast', 'Bạch Hổ Thánh Tôn'),
    ('nine_tail_fox', 'Cửu Vĩ Đế Hồ'),
    ('mythic_turtle', 'Huyền Vũ Thần Quy'),
    ('azure_celestial_roc', 'Bích Ẩn Thần Ưng'),
    ('chaos_ancestral_dragon', 'Hỗn Độn Tổ Long'),
    ('golden_lion_king', 'Kim Cương Sư Vương'),
]
SPIRITS=[('cloud_sword_immortal','Vân Du Kiếm Tiên'),('lotus_marshal','Liên Hoa Thần Tướng'),('abyss_oni','Cửu U Quỷ Vương')]
def box(m,b,n,p,size,mat,q=(0,0,0,1),lod='base'):
    m['parts'].append(dict(id=n,bone=b,type='block',blockState='minecraft:'+mat,translation=p,rotation=q,scale=size,origin='center',lodGroup=lod))
def rod(m,b,n,a,c,w,d,mat,lod='base'):
    dx,dy,dz=[v-u for u,v in zip(a,c)]
    length=sqrt(dx*dx+dy*dy+dz*dz)
    norm=sqrt(2*(1+dy/length))
    q=[dz/length/norm,0,-dx/length/norm,norm/2] if norm>1e-6 else [1,0,0,0]
    box(m,b,n,[(u+v)/2 for u,v in zip(a,c)],[w,length+min(w,d)*.32,d],mat,q,lod)
def write(name,entries):
    with zipfile.ZipFile(OUT/(name+'.ldpet'),'w') as archive:
        for k,v in entries.items():
            info=zipfile.ZipInfo(k);info.compress_type=zipfile.ZIP_DEFLATED
            archive.writestr(info,json.dumps(v,ensure_ascii=False,separators=(',',':')).encode())
def qmul(a, b):
    x,y,z,w = a; X,Y,Z,W = b
    return [w*X+x*W+y*Z-z*Y, w*Y-x*Z+y*W+z*X, w*Z+x*Y-y*X+z*W, w*W-x*X-y*Y-z*Z]
def qeuler(rx=0.0, ry=0.0, rz=0.0):
    ax, ay, az = radians(rx)/2, radians(ry)/2, radians(rz)/2
    q = qmul(qmul([0,sin(ay),0,cos(ay)], [sin(ax),0,0,cos(ax)]), [0,0,sin(az),cos(az)])
    n = sqrt(sum(v*v for v in q))
    return [round(v/n, 6) for v in q]
def hit_curve(u):
    pts = ((0,0),(.2,-.42),(.36,-.48),(.56,1.0),(.68,.92),(.9,0),(1,0))
    for (a,x),(b,y) in zip(pts, pts[1:]):
        if u <= b:
            k = (u-a)/(b-a); k = k*k*(3-2*k); return x+(y-x)*k
    return 0.0
def hold_curve(u):
    pts = ((0,0),(.28,.65),(.48,1.0),(.72,1.0),(.92,0),(1,0))
    for (a,x),(b,y) in zip(pts, pts[1:]):
        if u <= b:
            k = (u-a)/(b-a); k = k*k*(3-2*k); return x+(y-x)*k
    return 0.0

def spirit(id,name,kind):
    m=dict(schemaVersion=1,id='is7mc:'+id,displayName=name,units='block',basis='engine_y_up_z_forward',bones=[],parts=[],animations=[])
    cloth,metal,light=[('white_concrete','oxidized_copper','sea_lantern'),('crimson_planks','gold_block','ochre_froglight'),('blackstone','nether_wart_block','shroomlight')][kind]
    def bone(b,parent,pos):
        obj=dict(id=b,pivot=pos,rotation=[0,0,0,1],scale=[1,1,1])
        if parent:obj['parent']=parent
        m['bones'].append(obj)
    def part(b,n,p,size,mat):box(m,b,n,p,size,mat)
    def line(b,n,a,c,w,d,mat):rod(m,b,n,a,c,w,d,mat)
    bone('root',None,[0,0,0]);bone('torso','root',[0,.80,0]);bone('head','torso',[0,.33,0])
    chest=[.34,.46,.58][kind]
    part('torso','robe',[0,.04,0],[chest,.52,.26],cloth)
    part('torso','sash',[0,-.13,.005],[chest+.025,.082,.29],metal)
    part('torso','buckle',[0,-.13,.16],[.098,.085,.046],light)
    part('torso','collar',[0,.304,0],[.182,.117,.172],metal)
    part('head','face',[0,.115,.018],[.26,.26,.225], 'smooth_sandstone' if kind<2 else 'gray_concrete')
    part('head','hair',[0,.237,-.015],[.294,.116,.265],metal if kind==1 else 'black_concrete')
    for s,side in [(-1,'l'),(1,'r')]:
        arm='arm_'+side;leg='hem_'+side
        bone(arm,'torso',[s*(chest/2+.019),.19,0]);bone(leg,'torso',[s*.09,-.17,0])
        part('head','eye_'+side,[s*.066,.14,.134],[.055,.03,.027],light if kind else 'black_concrete')
        line(arm,'sleeve_'+side,(0,0,0),(s*.07,-.235,.03),.17,.19,cloth)
        line(arm,'bracer_'+side,(s*.07,-.21,.035),(s*.09,-.34,.075),.121,.14,metal)
        part(arm,'hand_'+side,[s*.09,-.345,.08],[.103,.108,.112],'smooth_sandstone' if kind!=2 else 'basalt')
        line(leg,'skirt_'+side,(0,0,0),(s*.08,-.35,-.035),.205,.25,cloth)
        line(leg,'hem_trim_'+side,(s*.065,-.30,-.035),(s*.085,-.36,-.036),.217,.26,metal)
        part(leg,'boot_'+side,[s*.079,-.42,.02],[.143,.14,.22],'polished_blackstone')
        if kind==2:
            line('head','horn_base_'+side,(s*.105,.21,0),(s*.265,.39,-.05),.10,.115,metal)
            line('head','horn_tip_'+side,(s*.265,.39,-.05),(s*.214,.58,-.025),.062,.071,'bone_block')
            line('head','tusk_'+side,(s*.096,.024,.106),(s*.126,.10,.162),.043,.05,'bone_block')
        if kind==1:
            for i in range(3):
                part(arm,'lamellar_'+side+str(i),[s*(.02+.016*i),.025-.052*i,.005],[.236-i*.014,.079,.24],metal if i!=1 else cloth)
        if kind==0:
            line('head','ribbon_'+side,(s*.09,.24,-.08),(s*.15,-.16,-.17),.057,.062,metal)
        line('torso','lapel_'+side,(s*(chest*.44),.23,.123),(-s*.03,-.09,.15),.043,.035,metal)
    arm='arm_r';hand=(.09,-.345,.08)
    if kind==0:
        part('head','topknot',[0,.34,-.044],[.135,.15,.14],'black_concrete')
        line(arm,'sword_grip',hand,(.16,-.29,.22),.062,.066,metal)
        line(arm,'guard',(.04,-.32,.21),(.27,-.245,.21),.055,.073,metal)
        line(arm,'jian',(.155,-.28,.21),(.47,.27,.64),.099,.047,'iron_block')
        line(arm,'jian_edge',(.17,-.26,.22),(.49,.30,.66),.038,.056,light)
        line(arm,'jian_tip',(.46,.25,.62),(.52,.36,.71),.052,.032,'quartz_block')
        # jade spirit cloud belt charm
        part('torso','cloud_charm',[-.19,-.15,.08],[.085,.085,.06],light)
    elif kind==1:
        line(arm,'spear_haft',(.09,-.83,.08),(.09,.79,.08),.057,.061,'stripped_dark_oak_log')
        line(arm,'spear_tassel',(.09,.56,.08),(.16,.38,.12),.065,.065,'red_concrete')
        for i in [-1,0,1]:line(arm,'lotus_blade'+str(i),(.09,.64,.08),(.09+i*.13,.99-abs(i)*.12,.08),.085,.048,metal)
        part(arm,'spear_gem',[.09,.68,.08],[.09,.11,.085],light)
        for i in range(5):line('head','crown'+str(i),((i-2)*.05,.26,0),((i-2)*.078,.43-abs(i-2)*.037,-.03),.061,.074,metal)
    else:
        line(arm,'cleaver_haft',hand,(.12,-.22,.25),.08,.08,'stripped_dark_oak_log')
        line(arm,'cleaver',(.12,-.22,.24),(.27,.11,.47),.29,.092,'polished_blackstone')
        line(arm,'cleaver_edge',(.22,-.24,.24),(.37,.09,.47),.075,.088,'iron_block')
        line(arm,'cleaver_ember',(.18,-.08,.34),(.28,.08,.44),.065,.11,light)
        for s in [-1,1]:
            line('torso','mantle'+str(s),(s*.20,.21,-.09),(s*.39,-.28,-.27),.23,.12,'nether_wart_block')
            part('torso','ember_stud_'+str(s),[s*.22,.24,-.04],[.09,.09,.09],light)
    regalia(m,kind,rod,box,bone)
    # Assign clean 3-tier LOD (full <= 90, base <= 50, far <= 30) keeping iconic silhouettes intact at far range.
    DETAIL_PREFIXES = ('buckle','lapel','tusk','ribbon','lamellar','hem_trim','eyebrow','fringe','nose','cuirass','pauldron','barb','rib','spear_tassel','cloud_charm','ember_stud','calyx','jian_edge')
    FAR_PREFIXES = ('robe','sash','face','hair','sleeve','skirt','boot','hat_crown','jian','spear_haft','lotus_blade','cleaver','horn_base','horn_tip','mantle','hunched_back','scarf_fold','scarf_sweep','petal_','brim_0_','brim_3_','brim_6_','brim_9_','eye_')
    for p in m['parts']:
        pid = p['id']
        if pid.startswith(DETAIL_PREFIXES) or (pid.startswith('brim_') and pid.endswith('_1')):
            p['lodGroup'] = 'detail'
        else:
            p['lodGroup'] = 'base'
        if p['lodGroup'] == 'base' and pid.startswith(FAR_PREFIXES):
            p['far'] = True
    # Cap base <= 50 and far <= 30 cleanly by volume for high-part spirits (e.g. cloud_sword_immortal hat brim facets)
    base_parts = [p for p in m['parts'] if p['lodGroup'] == 'base']
    if len(base_parts) > 50:
        for p in sorted(base_parts, key=lambda q: (0 if q['id'].startswith('brim_') else 1, q['scale'][0]*q['scale'][1]*q['scale'][2]))[:len(base_parts)-50]:
            p['lodGroup'] = 'detail'; p.pop('far', None)
    far_parts = [p for p in m['parts'] if p.get('far')]
    if len(far_parts) > 30:
        for p in sorted(far_parts, key=lambda q: q['scale'][0]*q['scale'][1]*q['scale'][2])[:len(far_parts)-30]:
            p.pop('far', None)
    entries={'manifest.json':dict(formatVersion=1,modelId=m['id'],modelPath='model.json'),'model.json':m}
    for clip,duration in [('idle',3.2+kind*.3),('glide',1.45+kind*.18),('roar',1.35+kind*.15)]:
        full=id+'_'+clip;m['animations'].append('is7mc:'+full); tracks=[]
        N=24
        for i,b in enumerate(m['bones']):
            bid=b['id']; keys=[]
            for j in range(N+1):
                u=j/N; t=2*pi*u; s1=sin(t); c1=cos(t); s2=sin(2*t)
                h=hit_curve(u) if clip=='roar' else 0.0; k=hold_curve(u) if clip=='roar' else 1.0
                if bid=='root':
                    if clip=='idle': val=[0.0, round(.055*(1-c1)/2, 6), 0.0]
                    elif clip=='glide': val=[round(.025*s1, 6), round(.085*(1-c1)/2, 6), round(.035*sin(t-.4), 6)]
                    else: val=[0.0, round(.14*max(0.0,h) + .04*k, 6), round(.18*h, 6)]
                else:
                    rx = ry = rz = 0.0
                    if bid=='torso':
                        if clip=='idle': rx=4.2*s1; ry=4.5*sin(t-.5); rz=3.0*cos(t)
                        elif clip=='glide': rx=16.0+4.5*s1; ry=6.0*sin(t-.3); rz=5.5*s1
                        else: rx=-14.0*h + 6.0*k; ry=(26.0 if kind!=1 else -22.0)*h; rz=8.0*h
                    elif bid=='head':
                        if clip=='idle': rx=-4.0*sin(t-.4)+2.0*s2; ry=14.0*sin(t-.6); rz=5.0*sin(t-.2)
                        elif clip=='glide': rx=-13.0-3.5*s1; ry=7.0*sin(t-.5); rz=-4.0*s1
                        else: rx=-12.0*h+8.0*k; ry=-14.0*h; rz=6.0*sin(3*t)*k
                    elif bid=='arm_r':
                        if clip=='idle': rx=-16.0+12.0*sin(t-.3); ry=10.0*cos(t); rz=8.0+6.0*s1
                        elif clip=='glide': rx=-28.0+18.0*s1; ry=14.0*sin(t-.4); rz=16.0+8.0*cos(t)
                        else:
                            if kind==0: rx=-78.0*h-18.0*k; ry=32.0*h; rz=28.0*h
                            elif kind==1: rx=-64.0*h-24.0*k; ry=-18.0*h; rz=18.0*k
                            else: rx=-52.0*h-20.0*k; ry=24.0*h; rz=62.0*h
                    elif bid=='arm_l':
                        if clip=='idle': rx=8.0*sin(t-.6); ry=-8.0*cos(t); rz=-7.0-5.5*s1
                        elif clip=='glide': rx=22.0-16.0*s1; ry=-10.0*s1; rz=-14.0-6.0*cos(t)
                        else: rx=34.0*h; ry=-22.0*h; rz=-28.0*k
                    elif bid.startswith('hem_'):
                        side = 1.0 if bid=='hem_r' else -1.0
                        if clip=='idle': rx=6.0*sin(t-side*.5); ry=3.0*side*s1; rz=4.5*side*cos(t)
                        elif clip=='glide': rx=22.0+12.0*sin(t+(0 if side>0 else pi)); ry=4.0*side*s1; rz=6.0*side
                        else: rx=26.0*h*side + 12.0*k; rz=12.0*side*k
                    elif bid=='silk':
                        if clip=='idle': rx=10.0*s1; ry=22.0*sin(t-.4); rz=12.0*cos(t)
                        elif clip=='glide': rx=24.0+14.0*s1; ry=26.0*sin(t-.3); rz=16.0*s2
                        else: rx=28.0*k; ry=36.0*h; rz=20.0*sin(2*t)*k
                    elif bid=='lotus':
                        if clip=='idle': rx=4.0*s1; ry=6.0*cos(t); rz=16.0*s1
                        elif clip=='glide': rx=10.0+6.0*s1; ry=8.0*s1; rz=24.0*s1
                        else: rx=-10.0*k; ry=12.0*sin(2*t)*k; rz=360.0*u
                    val = qeuler(rx, ry, rz)
                keys.append(dict(t=round(duration*u,6),value=val))
            if clip != 'roar':
                keys[-1]['value'] = list(keys[0]['value'])
            tracks.append(dict(bone=bid,channel='TRANSLATION' if bid=='root' else 'ROTATION',keys=keys))
        entries['animations/'+full+'.json']=dict(schemaVersion=1,id='is7mc:'+full,durationSeconds=duration,loop=clip!='roar',tracks=tracks,events=[])
    write(id,entries)
if __name__=='__main__':
    for id,name in BEASTS:
        src = V4_DIR/(id+'.ldpet')
        if not src.exists():
            src = ROOT/'assets/archives'/(id+'.ldpet')
        with zipfile.ZipFile(src) as z:
            entries={k:json.loads(z.read(k)) for k in z.namelist()}
        entries['model.json']['displayName']=name
        write(id,entries)
    for i,(id,name) in enumerate(SPIRITS):spirit(id,name,i)
