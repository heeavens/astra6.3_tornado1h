import * as T from 'three'
import {Solid,group,glow,mesh,vec} from './geometry.js'
import {PI,TAU,sin,cos,max,atan2,abs,clamp,smooth,dist,rng,choose,floor} from './math.js'
import {roadX,roadZ,height,surface,towns,nearbyTown,GRID,intersection} from './map.js'
import {building,station,silo,waterTower,turbine,blades,pump,pole,simpleCar,treeMaterial,treeGeometry,board} from './props.js'
import {sampleWind} from './simulation.js'

const lodNear=385,sector=250,range=2250
const hash=(x,z)=>Math.floor(x/sector)+Math.floor(z/sector)*1000
const temp=new T.Object3D()
export class County{
 constructor(scene,land){
  this.land=land;this.scene=scene;this.root=group(scene)
  this.random=rng(1134);this.cells=new Map();this.templates={};this.batches=[]
  this.count=0;this.last=vec(1e4,0,1e4);this.destroyed=[];this.dirty=true
  this.lastScar=null;this.wrecks=[];this.trees=[];this.rotors=[];this.chips=[]
  this.lamps=[]
  this.dark={value:0}
  this.defineTemplates()
  this.settle()
  this.farms()
  this.verges()
  this.power()
  this.wild()
  this.batch()
  this.makeTraffic()
  this.makeFragments()
 }
 defineTemplates(){
  this.mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // The same mesh atlas can be used in the afternoon and at night. Identify
  // window panes and fixtures from their paint at the vertex stage.
  this.housing=this.mat.clone()
  this.housing.onBeforeCompile=shader=>{
   shader.uniforms.afterDark=this.dark
   shader.vertexShader='varying vec4 panelCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 paneTint=vec3(0.056128,0.095307,0.138432);
    vec3 bulbTint=vec3(1.,.846873,.610496);
    float emiss=distance(color.rgb,paneTint)<.0008?1.:(distance(color.rgb,bulbTint)<.0008?2.:0.);
    float seed=0.;
    #ifdef USE_INSTANCING
     seed=fract(instanceMatrix[3].x*.027 + instanceMatrix[3].z*.143);
    #endif
    panelCoord=vec4(position.x+position.z,position.y,emiss,seed);
   `)
   shader.fragmentShader='varying vec4 panelCoord;\nuniform float afterDark;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 uvWall=panelCoord.xy;
    float rib=abs(fract(uvWall.y*4.5)-.5);
    float grain=fract(52.982*fract(dot(floor(uvWall*47.),vec2(.06711,.005837))));
    float fade=1.-smoothstep(.028,.21,fwidth(uvWall.y));
    float glowType=panelCoord.z;
    if(glowType<.5){
     outgoingLight*=.885+.098*smoothstep(-.4,1.3,uvWall.y)+
       fade*(.107*grain-.235*smoothstep(.417,.478,rib)+.035*sin(uvWall.x*35.));
    }else if(glowType<1.5){
     float lamp=step(.24,fract(panelCoord.w*4.1+floor(uvWall.x*.24)*.712));
     outgoingLight+=vec3(.895,.454,.142)*lamp*afterDark*(.74+.225*sin(uvWall.x*7.9)*fade);
     outgoingLight+=vec3(.03,.055,.086)*(1.-afterDark)*smoothstep(1.,3.,uvWall.y);
    }else{
     outgoingLight+=vec3(1.,.762,.424)*afterDark*2.;
    }
    #include <opaque_fragment>
   `)
  }
  const lib=this.templates
  const reg=(key,model,box,threshold,extra={})=>{
   const geo=model(false),far=extra.lod?model(true):null
   lib[key]={name:key,geo:geo.geometry?geo.geometry():geo,far:far?.geometry?far.geometry():far,box,threshold,mat:extra.structure?this.housing:this.mat,count:0,limit:range,near:lodNear,...extra}
  }
  for(const [i,tint] of [0xe3d5b9,0x939e86,0xd1d2c9,0xb38d71].entries())reg('house'+i,l=>building('house',tint,[0x434a4b,0x634132,0x586371,0x474142][i],l),[6.58,4.52],178,{lod:true,structure:true})
  for(const [type,tint,roof,w,d] of [
   ['barn',0x973728,0x6a7074,7,11],['shop',0xa79784,0x396777,9,5.5],['church',0xe8e3d3,0x454947,5,10]
  ])reg(type,l=>building(type,tint,roof,l),[w,d],type==='barn'?144:206,{lod:true,structure:true})
  reg('silo',silo,[4.7,4.7],242,{lod:true,structure:true,limit:3300})
  reg('tank',waterTower,[5.6,5.6],332,{lod:true,structure:true,limit:4000,near:740})
  reg('fuel',station,null,189,{lod:true,structure:true})
  reg('streetlamp',()=>new Solid().cyl(0x505656,0,3.682,0,.108,7.88,8,0,0,0,.64)
    .cyl(0x686b66,0,.323,0,.237,.755,8)
    .beam(0x757675,[0,7.48,0],[1.5,8.17,0],.067)
    .beam(0x777e81,[1.5,8.17,0],[2.67,8.17,0],.069)
    .box(0x515657,2.77,8.16,0,1.28,.215,.543)
    .box(0xffedcd,2.77,8.018,0,1.112,.144,.423),[.14,.14],151,{mat:this.housing,limit:800})
  reg('post',()=>new Solid().box(0xb7b9b8,0,2.38,0,.607,5.177,.607),[.31,.31],214,{limit:180})
  reg('turbine',turbine,[1.9,1.9],298,{limit:4600})
  reg('rotor',blades,null,298,{limit:4600,rotor:true})
  reg('oil',pump,[5.7,2],234,{limit:1550})
  reg('pole',pole,[.18,.18],133,{lod:true,limit:1450,near:235})
  reg('poleTop',()=>new Solid().cyl(0x48392b,0,1,0,.173,2.54,7),null,500,{limit:620})
  reg('stump',()=>new Solid().cyl(0x483627,0,.494,0,.296,1.206,6,0,0,0,.66),null,500,{limit:500})
  reg('fallen',()=>new Solid().cyl(0x483627,0,.296,-3.45,.296,6.442,6,PI/2).beam(0x483627,[0,.33,-5],[1.94,.97,-7],.15),null,500,{limit:470})
  reg('bale',()=>new Solid().cyl(0xbc9a4e,0,.794,0,.861,1.689,14,0,0,PI/2).cyl(0x947134,0,.794,0,.882,.053,14,0,0,PI/2),[.807,.832],84,{limit:760})
  reg('fence',()=>new Solid().box(0x69543e,0,.607,0,.121,1.61,.139).box(0x8c785a,0,.961,2.98,.088,.116,6.03).box(0x917a5a,0,.528,2.98,.075,.113,6.03),null,93,{limit:454})
  reg('guard',()=>new Solid().box(0x8f9493,0,.394,0,.114,.95,.12).box(0x939b9a,0,.702,2,.079,.257,4.135).box(0xcacdd0,0,.799,2,.154,.034,4.12),null,140,{limit:455})
  reg('marker',()=>new Solid().box(0xdcd6c7,0,.537,0,.105,1.222,.102).box(0x211c1c,0,.989,0,.115,.243,.113).box(0xf39b21,0,.99,.064,.083,.101,.02),null,120,{limit:450})
  reg('signpost',()=>new Solid().box(0x898783,0,1.517,0,.106,3.376,.123),[.1,.1],130,{limit:433})
  reg('caution',()=>new Solid().box(0x24272b,0,2.675,0,1.035,1.035,.059,0,0,.785).box(0xe4a924,0,2.675,.046,.967,.967,.041,0,0,.785).box(0x24272b,0,2.667,.083,.152,.858,.013).box(0x24272b,0,2.71,.081,.695,.151,.02),null,126,{limit:420})
  reg('mailbox',()=>new Solid().box(0x6a4930,0,.575,0,.112,1.304,.123).box(0x44484e,0,1.252,0,.541,.289,.264).box(0xb83f24,.089,1.384,.151,.042,.261,.029),null,88,{limit:200})
  for(let [i,c] of [0x823f35,0xcbc8bb,0x43515a,0x615d53,0x1e455e].entries()){
   reg('car'+i,l=>simpleCar(c,l),[.985,2.22],163,{lod:true,vehicle:true,limit:1000,near:175})
  }
  for(let i=0;i<3;i++){
   const mat=treeMaterial(i);this.trees.push(mat)
   reg('tree'+i,l=>treeGeometry(i,l),[.284,.284],i===1?150:119,{mat,lod:true,tree:true,near:214,limit:2010})
  }
  for(const key of ['road','speed','gas','motel','stop',...towns.map(t=>t.label)]){
   let w=key==='stop'?1.051:key==='speed'?1.21:key==='road'?1.43:4.15,h=key==='stop'?1.051:key==='speed'?1.46:key==='road'?1.27:2.08
   reg(key,()=>new T.PlaneGeometry(w,h),null,130,{mat:board(key),limit:480})
  }
  const debris=new Solid()
  const rnd=rng(1687)
  for(let i=0;i<38;i++)debris.box(choose([0x795b3f,0x5b594e,0x855446,0x9b927c],rnd),(rnd()-.5)*12,rnd()*.64,(rnd()-.5)*9,.46+rnd()*3,.12+rnd()*.48,.6+rnd()*1.45,rnd()*.62,rnd()*PI,rnd()*.35)
  reg('ruin',()=>debris,null,500,{limit:605})
 }
 add(key,x,z,ry=0,size=1,dy=0){
  const t=this.templates[key]
  let entry={x,z,y:height(x,z)+dy,ry,size,t,dead:false,original:true}
  this.insert(entry);t.count++
  return entry
 }
 insert(e){
  const h=hash(e.x,e.z)
  if(!this.cells.has(h))this.cells.set(h,[])
  this.cells.get(h).push(e);this.count++
 }
 sign(type,x,z,ang=0,h=2.75){
  this.add('signpost',x,z,ang,h/2.87)
  return this.add(type,x+.08*sin(ang),z+.08*cos(ang),ang,1,h)
 }
 settle(){
  const R=this.random
  for(const town of towns){
   const {x,z,i,j}=town
   this.add('tank',x-133,z-125)
   this.add('church',x-119,z+128,PI*.5)
   const fuel=this.add('fuel',x+35,z+31)
   for(let j=0;j<6;j++){
    const zz=z-148+j*57,side=j%2?1:-1
    const xx=roadX(i,zz)+side*8.5
    const post=this.add('streetlamp',xx,zz,side===1?PI:0)
    this.lamps.push({entry:post,sprite:glow(this.root,xx-2.77*side,post.y+7.928,zz,0xffcb78,8.75,.87)})
   }
   for(let dx of [-8,0,8])this.lamps.push({entry:fuel,sprite:glow(this.root,x+35+dx,fuel.y+5.06,z+33.78,0xffce97,5.75,.67)})
   for(let q of [-8,0,8])this.add('post',x+35+q,z+31)
   this.add('shop',x+38,z+54,PI)
   this.sign('gas',x+13,z+48,-.4,6.32)
   for(let j=0;j<6;j++){
    const xx=x+(j%2?70:-73),zz=z+(j-2.5)*41
    if(surface(xx,zz)===2)this.add('mailbox',xx,zz,j%2?PI:0)
   }
   this.add('car1',x+58,z+46,PI*.103)
   this.add('car2',x+24,z+49,-.122)
   this.add('shop',x-41,z+31,-PI/2)
   this.sign('motel',x-20,z+49,.39,4.716)
   for(let a of [-141,-109,-56,-29,32,58,112,143])for(let b of [-141,-110,-54,-30,32,59,111,144]){
    if(a>0&&a<85&&b>0&&b<85||a<0&&a>-85&&b>0&&b<85||a<-85&&abs(b)>85||R()<.144)continue
    const px=x+a+(R()-.5)*4,pz=z+b+(R()-.5)*3
    if(surface(px,pz)<2)continue
    const shop=abs(a)<60&&b<-20&&b>-70
    const facing=abs(b+29)<6||abs(b+109)<6||abs(b-58)<6||abs(b-144)<5
    this.add(shop?'shop':'house'+floor(R()*4),px,pz,facing?0:PI,.857+R()*.212)
    if(R()<.46)this.add('car'+floor(R()*5),px+8.891,pz+3.99*(facing?1:-1),R()*.41)
    if(R()<.75)this.add('tree'+floor(R()*2),px-9.887,pz-5+R()*14,R()*PI,.61+R()*.72)
   }
   for(let s of [-1,1]){
    // Cross-street stop signs flank the through highway.
    const junction=x-10.829*s
    this.sign('stop',junction,roadZ(j,junction)+7.02*s,-s*PI/2,2.184)
    for(const lane of [-1,1]){
     const xx=x+lane*85
     const zz=roadZ(j,xx)
     const px=xx+s*5.33,pz=zz+s*10.67
     if(surface(px,pz)===2)this.sign('stop',px,pz,s>0?0:PI,2.184)
    }
    let za=z+s*243
    this.sign(town.label,roadX(i,za)+s*8.224,za,s<0?PI:0)
    this.sign('speed',roadX(i,za+s*65)+s*7.472,za+s*65,s<0?PI:0)
   }
  }
 }
 farms(){
  const R=this.random
  const farm=(x,z,angle)=>{
   const place=(name,dx,dz,rot=0,size=1)=>this.add(name,x+cos(angle)*dx+sin(angle)*dz,z-sin(angle)*dx+cos(angle)*dz,angle+rot,size)
   place('barn',0,0,0,1.16)
   place('silo',-17,-6);place('silo',-29,-6,0,.885)
   place('house'+floor(R()*4),31,-6,0,1.18)
   place('car'+floor(R()*5),24,8,.35)
   for(let k=0;k<8;k++)place('tree'+floor(3*R()),45+R()*19,-27+k*5.755,R()*PI,.85+R()*.5)
   for(let j=0;j<10;j++)place('fence',-21+j*6,20,PI*.5)
   for(let j=0;j<6;j++)place('bale',-25+R()*13,7+R()*6,1.55)
  }
  farm(-66,973,PI*.5);farm(98,552,-PI*.5);farm(-127,172,PI*.5)
  this.sign('road',9.127,1069)
  this.add('mailbox',-7.893,997)
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
   const z=j*GRID-230+235+R()*407,s=R()>.5?-1:1
   const x=roadX(i,z)+s*(51+R()*101)
   if(!nearbyTown({x,z},320)&&R()<.713&&!(i===0&&j>=0&&j<2))farm(x,z,s*-.5*PI)
   if(R()<.66){
    let cx=x+s*234,cz=z+R()*114
    for(let k=0;k<25;k++){
     const px=cx+(R()-.5)*353,pz=cz+(R()-.5)*287
     if(surface(px,pz)===2)this.add('bale',px,pz,R()*.28,R()*.352+.878)
    }
   }
   if(z>2150&&R()>.49)this.add('oil',x-347,z-163,R()*PI)
  }
  for(let [cx,cz] of [[1071,420],[-1866,-3356],[2779,2639],[-3309,1441]]){
   for(let i=0;i<10;i++){
    const x=cx+(i-4.5)*163,z=cz+R()*184
    if(nearbyTown({x,z},345)||surface(x,z)!==2)continue
    let yaw=R()*.65-.36
    this.add('turbine',x,z,yaw)
    const rotor=this.add('rotor',x+sin(yaw)*4.56,z+cos(yaw)*4.56,yaw,1,71)
    rotor.y=height(x,z)+71;rotor.offset=R()*PI
   }
  }
 }
 verges(){
  const R=this.random
  for(let i=-4;i<=4;i+=2){
   for(let z=-5100;z<5100;z+=48){
    const x=roadX(i,z)
    if(abs(z-roadZ(Math.round((z+230)/900),x))<14||nearbyTown({x,z},232))continue
    this.add('marker',x-6.427,z,PI);this.add('marker',x+6.427,z)
    const q=roadZ(i,z)
    if(abs(z-roadX(Math.round(z/900),q))>17){
     this.add('marker',z,q-6.34,PI/2);this.add('marker',z,q+6.34,-PI/2)
    }
   }
   for(let j=-5;j<=5;j++){
    const p=intersection(i,j)
    if(nearbyTown(p))continue
    const z=p.z+59
    this.add('signpost',roadX(i,z)+7.738,z)
    this.add('caution',roadX(i,z)+7.738,z,0,1,0)
   }
   for(let z=-4700;z<4760;z+=310){
    const s=R()<.487?-1:1
    if(R()>.22)for(let k=0;k<27;k++){
     let zz=z+k*6,x=roadX(i,zz)+s*(i===0?15.6:13.33)
     if(abs(zz-roadZ(Math.round((zz+230)/900),x))<12||nearbyTown({x,z:zz},247))continue
     this.add('fence',x,zz,atan2(roadX(i,zz+6)-roadX(i,zz),6))
    }
   }
  }
  for(let z=758;z<881;z+=4)for(let s of [-1,1])this.add('guard',s*6.05,z)
 }

 power(){
  // Connections follow the slope of each span and sag between crossarms.
  const cables=[],span=58
  for(let i=-4;i<=4;i+=2){
   let prev=null
   for(let z=1096-110*span;z<=5100;z+=span){
    let x=roadX(i,z)-10.684
    if(abs(z-roadZ(Math.round((z+230)/900),x))<7)continue
    const next=this.add('pole',x,z)
    if(prev){
     const idx=cables.length
     for(let dx of [-1.624,0,1.624])for(let j=0;j<7;j++){
      for(let f of [j/7,(j+1)/7])cables.push(prev.x+(x-prev.x)*f+dx,prev.y+(next.y-prev.y)*f+10.528-sin(PI*f)*1.193,prev.z+(z-prev.z)*f)
     }
     ;(prev.cables??=[]).push(idx);(next.cables??=[]).push(idx)
    }
    prev=next
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(cables,3))
  this.cable=geo.attributes.position;this.cableBackup=this.cable.array.slice()
  const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x282a27,transparent:true,opacity:.76}))
  this.root.add(lines)
 }
 wild(){
  const R=this.random
  for(let k=0;k<156;k++){
   let x=(R()-.5)*10300,z=(R()-.5)*10300,a=R()*PI,wide=R()*47+12
   for(let j=0;j<44;j++){
    const u=x+cos(a)*(j-22)*6+R()*wide,v=z+sin(a)*(j-22)*6+R()*wide
    if(surface(u,v)<2||nearbyTown({x:u,z:v},213)||abs(u)<8||abs(u)<260&&v>370&&v<1140)continue
    this.add('tree'+(R()<.136?2:floor(R()*2)),u,v,R()*PI,.53+R()*1.05)
   }
  }
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
   const x=i*900+(R()>.49?1:-1)*36,z=roadZ(j,x)+280
   if(R()<.51&&i!==0)for(let k=0;k<26;k++)this.add('tree'+floor(R()*3),x+R()*9,z+k*9,R(),.65+R()*.71)
  }
  for(let i=0;i<26;i++)this.add('tree'+(i%2),-46-5*R(),794-i*8,R()*2,.82+R()*.61)
 }
 batch(){
  for(const t of Object.values(this.templates)){
   const maxCount=t.name==='ruin'||t.name==='stump'||t.name==='poleTop'||t.name==='fallen'?800:t.count
   const make=(geo,shadow)=>{
    const inst=new T.InstancedMesh(geo,t.mat,max(1,maxCount))
    inst.castShadow=shadow;inst.receiveShadow=shadow;inst.frustumCulled=false;inst.count=0
    inst.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.batches.push(inst);this.root.add(inst);return inst
   }
   t.mesh=make(t.geo,true);if(t.far)t.simple=make(t.far,false)
  }
 }
 nearby(x,z,r,fn){
  const first=floor((x-r)/sector),end=floor((x+r)/sector)
  for(let j=floor((z-r)/sector);j<=floor((z+r)/sector);j++)for(let i=first;i<=end;i++){
   const cell=this.cells.get(i+j*1000)
   if(cell)for(let u=cell.length-1;u>=0;u--)fn(cell[u])
  }
 }
 populate(eye,quality){
  this.last.copy(eye);this.dirty=false
  for(let m of this.batches)m.count=0
  this.rotors.length=0
  const factor=quality===2?1:quality===1?.79:.61
  const add=entry=>{
   if(entry.dead)return
   const t=entry.t,d2=(entry.x-eye.x)**2+(entry.z-eye.z)**2
   if(d2>(t.limit*factor)**2)return
   let mesh=t.simple&&d2>(t.near*factor)**2?t.simple:t.mesh
   if(mesh.count>=mesh.instanceMatrix.count)return
   if(t.rotor){entry.id=mesh.count;this.rotors.push(entry)}
   temp.position.set(entry.x,entry.y,entry.z)
   temp.rotation.set(entry.rx||0,entry.ry,entry.rz||0,'YXZ')
   temp.scale.setScalar(entry.size);temp.updateMatrix()
   mesh.setMatrixAt(mesh.count++,temp.matrix)
  }
  this.nearby(eye.x,eye.z,2250*factor,add)
  for(const e of this.wrecks)add(e)
  for(let m of this.batches){
   m.visible=m.count>0
   if(m.visible){
    m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16)
    m.instanceMatrix.needsUpdate=true
   }
  }
 }
 makeTraffic(){
  this.cars=[]
  const R=this.random
  for(let i=0;i<56;i++){
   let dir=i%2===0?1:-1
   const t=this.templates['car'+(i%5)],obj=group(this.root)
   mesh(obj,t.geo,t.mat)
   const signals=[-1,1].map(s=>glow(obj,s*.707,.86,-2.36,0xffdb94,1.69,.583))
   const car={t,obj,signals,x:0,z:0,ry:0,size:1.04,dead:false,moving:true,lane:2*(i%5-2),vertical:i<30,dir,speed:dir*(12+R()*9),at:(R()-.5)*9200}
   if(i===2){car.at=-419;car.speed=19}
   if(i===7){car.at=780;car.speed=-16.7}
   if(car.vertical&&car.lane===0&&car.dir===1&&car.at> -370&&car.at<1400)car.at+=2290
   if(!car.vertical&&(car.lane===0||car.lane===2)&&abs(car.at)<1100)car.at+=2040
   car.startAt=car.at
   this.cars.push(car)
  }
 }
 updateTraffic(g,dt,eye){
  const p=g.p
  for(let e of this.cars){
   if(e.dead){e.obj.visible=false;continue}
   const dx=e.x-p.x,dz=e.z-p.z,behind=(e.vertical?dz:-dx)*e.dir
   const braking=behind>0&&behind<32&&abs(e.vertical?dx:dz)<3.7
   e.at+=dt*e.speed*(e.vertical?-1:1)*(braking?smooth(6,30,behind):1)
   if(abs(e.at)>5100)e.at=-Math.sign(e.at)*5098
   if(e.vertical){
    e.x=roadX(e.lane,e.at)+2.31*e.dir;e.z=e.at
    e.ry=atan2(roadX(e.lane,e.z+1)-roadX(e.lane,e.z),1)+(e.dir===1?0:PI)
   }else{
    e.x=e.at;e.z=roadZ(e.lane,e.at)+2.31*e.dir
    e.ry=-PI*.5-atan2(roadZ(e.lane,e.x+1)-roadZ(e.lane,e.x),1)+(e.dir===1?0:PI)
   }
   e.obj.visible=dist(e,eye)<865
   if(e.obj.visible){
    e.y=height(e.x,e.z);e.obj.position.set(e.x,e.y,e.z)
    const slope=height(e.x-sin(e.ry),e.z-cos(e.ry))-e.y
    e.obj.rotation.set(slope,e.ry,0,'YXZ')
    for(let s of e.signals)s.visible=g.storm.cover>.39||g.hour>=18.5||g.hour<7
   }
  }
 }
 makeFragments(){
  const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),490)
  m.castShadow=true;m.frustumCulled=false;m.count=0;this.root.add(m);this.frags=m
  this.fragColor=new T.Color()
 }
 break(e,g,wind,collision=false){
  if(e.dead)return
  e.dead=true;this.destroyed.push(e);this.dirty=true
  if(!collision)g.storm.damage++
  const {x,z,ry,size,t}=e,y=e.y??height(x,z)
  const rnd=Math.random
  const wreck=(name,r=ry,dx=0,dz=0,dy=.04,rz=0)=>this.wrecks.push({x:x+dx,z:z+dz,y:height(x+dx,z+dz)+dy,ry:r,rz,size,t:this.templates[name]})
  if(t.tree){wreck('stump');wreck('fallen',rnd()*TAU)}
  if(t.vehicle){
   const fragment=group(this.root)
   mesh(fragment,t.geo,t.mat)
   fragment.position.set(x,y,z);e.fragment=fragment
   e.rotation=0;e.airTime=collision?.45:2.79;e.xv=wind.x*.47;e.zv=wind.z*.47;e.yv=collision?3:12.9
  }
  if(t.structure)wreck('ruin')
  if(t.name==='pole'){
   wreck('poleTop')
   for(let offset of e.cables||[])this.cable.array.fill(0,offset,offset+126)
   this.cable.needsUpdate=true
  }
  const amount=t.structure?28:t.tree?8:4
  for(let i=0;i<amount&&this.chips.length<490;i++)this.chips.push({
   x:x+(rnd()-.5)*(t.structure?10:1),z:z+(rnd()-.5)*(t.structure?9:1),y:y+rnd()*(t.tree?7:4),
   vx:wind.x*.19+(rnd()-.5)*6,vz:wind.z*.19+(rnd()-.5)*6,vy:(collision?3:8)+rnd()*11,
   color:t.tree?choose([0x483a22,0x596127,0x414126]):choose([0x775743,0x754836,0x635247,0x989d99]),
   life:rnd()*5+4,a:rnd()*9,size:(t.structure?1.79:.677)*(.43+rnd())
  })
 }
 destroy(g){
  const s=g.storm
  if(!this.lastScar||dist(s,this.lastScar)>max(7,s.radius*.29)){this.lastScar={x:s.x,z:s.z};this.land.scar(s.x,s.z,s.radius)}
  const fn=e=>{
   if(e.dead||dist(s,e)>s.radius*2.39+29)return
   const w=sampleWind(s,e.x,e.z,g.time,g.free?g.sandbox.wind/100:1)
   if(w.v>e.t.threshold)this.break(e,g,w)
  }
  this.nearby(s.x,s.z,s.radius*2.39+29,fn)
  for(let e of this.cars)fn(e)
 }
 // Sweep the chase camera boom through local building bounds. Return the
 // unobstructed fraction of the segment, including a small camera margin.
 clearance(p,eyeY,dx,dy,dz){
  let fraction=1
  this.nearby(p.x,p.z,68,e=>{
   if(e.dead||!e.t.structure||!e.t.box||abs(e.x-p.x)>65||abs(e.z-p.z)>65)return
   const c=cos(e.ry),s=sin(e.ry),x=p.x-e.x,z=p.z-e.z
   const u=x*c-z*s,v=x*s+z*c,du=dx*c-dz*s||1e-7,dv=dx*s+dz*c||1e-7
   const hw=e.t.box[0]*e.size+.53,hd=e.t.box[1]*e.size+.53
   const lo=(-hw-u)/du,hi=(hw-u)/du,start=(-hd-v)/dv,end=(hd-v)/dv
   const entry=Math.max(0,Math.min(lo,hi),Math.min(start,end))
   if(entry>Math.min(fraction,Math.max(lo,hi),Math.max(start,end)))return
   const roof=(e.t.name.startsWith('house')?6.86:e.t.name==='shop'?8:e.t.name==='barn'?14:35)*e.size
   if(eyeY+entry*dy<e.y+roof)fraction=entry
  })
  return fraction
 }
 collide(g){
  const p=g.p,r=g.car===2?1.19:g.car===3?1.16:.965
  const l=[1.38,1.755,3.073,1.916][g.car]
  const sx=sin(p.yaw),cz=cos(p.yaw)
  const fn=e=>{
   if(e.dead||!e.t.box||abs(e.x-p.x)>20||abs(e.z-p.z)>20)return
   const c=cos(e.ry),s=sin(e.ry),hw=e.t.box[0]*e.size,hd=e.t.box[1]*e.size
   for(let k of [-l,0,l]){
    const x=p.x+sx*k-e.x,z=p.z-cz*k-e.z
    const lx=x*c-z*s,lz=x*s+z*c
    let a=lx-clamp(lx,-hw,hw),b=lz-clamp(lz,-hd,hd),d=a*a+b*b
    if(d>=r*r)continue
    d=Math.sqrt(d)
    if(d<.00001){a=0;b=lz<0?-1:1;d=.001}
    else{a/=d;b/=d}
    const nx=a*c+b*s,nz=-a*s+b*c,along=nx*sx-nz*cz
    const speed=max(0,-(p.speed*along+(p.side+p.slide)*(nx*cz+nz*sx)))
    if(e.t.name==='bale'||(e.t.name==='pole'||e.t.name==='streetlamp'||e.t.name==='signpost')&&speed>13){
     this.break(e,g,{x:sx*p.speed,z:-cz*p.speed},true)
     if(e.t.name!=='bale')g.impact(speed*.58)
     p.speed*=.787;return
    }
    p.x+=nx*(r-d+.012);p.z+=nz*(r-d+.012)
    if(speed>0){
     g.impact(speed);p.speed+=1.17*speed*along;p.side*=.3;p.slide*=.24
     if(e.moving&&speed>6)this.break(e,g,{x:sx*p.speed,z:-cz*p.speed},true)
    }
   }
  }
  this.nearby(p.x,p.z,24,fn);for(let e of this.cars)fn(e)
 }
 update(g,dt,eye,q,sun){
  this.dark.value=smooth(.68,.079,sun)
  for(const {entry,sprite} of this.lamps){
    sprite.visible=!entry.dead&&this.dark.value>.014&&dist(entry,eye)<675
    if(sprite.visible)sprite.material.opacity=.86*this.dark.value*smooth(675,443,dist(entry,eye))
  }
  this.updateTraffic(g,dt,eye)
  if(this.dirty||this.last.distanceTo(eye)>16||this.quality!==q)this.populate(eye,q)
  this.quality=q
  for(let mat of this.trees)mat.userData.wind.value.set(g.time,clamp(g.wind.v/90,.04,1.4))
  for(let r of this.rotors){
   temp.position.set(r.x,r.y,r.z);temp.rotation.set(0,r.ry,g.time*.624+r.offset,'YXZ');temp.scale.setScalar(1);temp.updateMatrix()
   r.t.mesh.setMatrixAt(r.id,temp.matrix);r.t.mesh.instanceMatrix.needsUpdate=true
  }
  this.frags.count=0
  for(let i=this.chips.length-1;i>=0;i--){
   const f=this.chips[i],w=sampleWind(g.storm,f.x,f.z,g.time)
   f.life-=dt
   f.vx+=(w.x*.717-f.vx)*dt;f.vz+=(w.z*.717-f.vz)*dt;f.vy+=dt*(clamp(w.v*.081,0,18)-11)
   f.x+=f.vx*dt;f.z+=f.vz*dt;f.y+=f.vy*dt
   if(f.life<=0||f.y<height(f.x,f.z)){this.chips.splice(i,1);continue}
   temp.position.set(f.x,f.y,f.z);temp.rotation.set(f.a+g.time*2.4,f.a,g.time*4.3);temp.scale.set(f.size,.113,f.size*.315);temp.updateMatrix()
   const j=this.frags.count++;this.frags.setMatrixAt(j,temp.matrix);this.frags.setColorAt(j,this.fragColor.set(f.color))
  }
  this.frags.instanceMatrix.needsUpdate=true
  if(this.frags.instanceColor)this.frags.instanceColor.needsUpdate=true
  for(const e of this.destroyed)if(e.fragment&&e.airTime>0){
   const f=e.fragment
   f.position.x+=e.xv*dt;f.position.y+=e.yv*dt;f.position.z+=e.zv*dt;e.yv-=10*dt;e.airTime-=dt
   f.rotation.set(.65*sin(3*e.airTime),e.ry+e.airTime*.75,PI-e.airTime*3.376)
   const y=height(f.position.x,f.position.z)+1.843
   if((f.position.y<y&&e.yv<0)||e.airTime<=0){e.airTime=0;f.rotation.set(0,e.ry,PI);f.position.y=y}
  }
 }
 reset(){
  for(let e of this.destroyed){e.dead=false;e.fragment?.removeFromParent();e.fragment=null}
  this.cable.array.set(this.cableBackup);this.cable.needsUpdate=true;this.lastScar=null
  for(const c of this.cars){c.at=c.startAt;c.x=1e5;c.z=1e5}
  this.destroyed.length=0;this.wrecks.length=0;this.chips.length=0;this.dirty=true;this.land.clear()
 }
}

