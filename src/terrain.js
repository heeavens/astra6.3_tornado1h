import * as T from 'three'
import {rng,clamp,sin,cos,floor,mix,PI} from './math.js'
import {mapGLSL,height} from './map.js'
import {canvasTexture,vec} from './geometry.js'

function terrainMap(){
 const rand=rng(12354)
 const map=canvasTexture(1024,1024,(ctx,w,h)=>{
  const raw=ctx.createImageData(w,h),data=raw.data
  for(let i=0;i<raw.data.length;i+=4){data[i]=rand()*255;data[i+1]=128;data[i+2]=rand()*255;data[i+3]=255}
  for(let size=8;size<=1024;size*=2){
   const grid=Float32Array.from({length:size*size},()=>rand()-.5),amp=177*(8/size)**.52
   for(let j=0;j<w;j++)for(let i=0;i<w;i++){
    const u=i/w*size,v=j/w*size,x=floor(u),y=floor(v)
    let fx=u-x,fy=v-y
    fx*=fx*(3-2*fx);fy*=fy*(3-2*fy)
    let a=mix(grid[y*size+x],grid[y*size+(x+1)%size],fx)
    let b=mix(grid[((y+1)%size)*size+x],grid[((y+1)%size)*size+(x+1)%size],fx)
    data[(j*w+i)*4+1]+=mix(a,b,fy)*amp
   }
  }
  ctx.putImageData(raw,0,0)
  for(let j=0;j<20;j++){
   let x=rand()*w,y=rand()*h
   ctx.lineWidth=.42+rand()*1.34;ctx.beginPath();ctx.moveTo(x,y)
   const theta=rand()*PI*2
   ctx.strokeStyle='rgba(0,0,0,'+(.34+rand()*.5)+')'
   for(let k=0;k<rand()*117;k++){
    x+=cos(theta)*4+rand()*8-4;y+=sin(theta)*4+rand()*8-4
    ctx.lineTo(x,y)
   }
   ctx.stroke()
  }
 },false)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8
 return map
}
const shared=`
uniform sampler2D texGrain;
uniform sampler2D texTrack;
uniform float windClock,wetness,windForce;
uniform vec3 sunlight;
uniform float nightTime;
uniform vec3 carPos;
uniform vec2 faceCar;
uniform float carLamp;
varying vec3 worldPos;
`+mapGLSL+`
vec3 grain(vec2 p){return texture2D(texGrain,p).rgb;}
float landHash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float cropField(vec2 p){
 vec2 uv=roadCoord(p);
 vec2 id=floor(uv/vec2(450.,450.));
 return landHash(id+vec2(.1,.2));
}
vec3 plantColor(vec2 p,float type){
 float texan=smoothstep(1500.,3100.,p.y);
 vec3 a=mix(vec3(.321,.389,.136),vec3(.828,.633,.292),smoothstep(.24,.57,type));
 a=mix(a,vec3(.416,.444,.157),smoothstep(.6,.81,type));
 a=mix(a,vec3(.715,.517,.258),texan*.47);
 return a;
}
`
const landColor=`
 vec2 p=worldPos.xz;
 float range=length(cameraPosition-worldPos);
 vec2 rel=roadCoord(p);
 vec2 paved=mod(rel+900.,1800.)-900.,unpaved=mod(rel+450.,900.)-450.;
 float major=min(abs(paved.x),abs(paved.y)),minor=min(abs(unpaved.x),abs(unpaved.y));
 float other=townRoads(p);
 vec2 leg=abs(paved.x)<abs(paved.y)?p:p.yx;
 vec2 fineleg=abs(unpaved.x)<abs(unpaved.y)?p:p.yx;
 float xx=abs(paved.x)<abs(paved.y)?paved.x:paved.y;
 vec3 micro=grain(p*.083);
 float n=grain(p*.017).g,edge=grain(p*.249).g-.5;
 float m=grain(p*.003).g;
 float rough=micro.r-.5;
 float type=cropField(p);
 vec3 grass=plantColor(p,type);
 vec2 crop=mod(rel,450.)-225.;
 float cultivated=smoothstep(7.,23.,minor)*smoothstep(225.,221.,max(abs(crop.x),abs(crop.y)));
 float circle=length(crop);
 float rows=type>.77?circle:mix(p.x,p.y,step(.41,type));
 float signs=.5+.5*sin(rows*7.75);
 signs=mix(signs,.5,smoothstep(24.,185.,range));
 vec3 clay=mix(vec3(.37,.294,.206),vec3(.558,.306,.192),smoothstep(1900.,3300.,p.y));
 vec3 trail=mix(clay*1.35,vec3(.693,.523,.34),micro.g*.36);
 float farm=1.-smoothstep(.79,.81,type)*smoothstep(201.,204.,circle);
 vec3 field=mix(clay,grass,farm*mix(.83,1.,signs));
 vec3 pasture=mix(vec3(.455,.471,.195),vec3(.63,.521,.26),m);
 vec3 soil=mix(pasture,field,cultivated);
 if(other<240.)soil=mix(soil,vec3(.383,.465,.213),.78);
 soil*=.75+.39*m+.26*(n-.5)+.39*(micro.g-.5)+.1*edge;
 soil+=.16*rough+.069*(grain(p*.253).r-.5);
 soil*=1.-.142*wetness;
 float roadNoise=.054*rough+.16*edge+.053*(n-.5);
 float track=texture2D(texTrack,vec2(.5+p.x/10240.,.5-p.y/10240.)).r;
 soil=mix(soil,clay*(.75+rough*.42),track*.87);
 float gravel=max(1.-smoothstep(5.58,7.53,major+roadNoise*8.),1.-smoothstep(3.21,4.76,minor+roadNoise*8.));
 gravel=max(gravel,1.-smoothstep(.2,1.58,other+roadNoise*4.));
 float wheelLine=abs(mod(minor+.22,2.1)-1.05);
 float rut=grain(fineleg*vec2(.44,.012)).g;
 trail*=.76+.237*n+.33*rough+.33*(rut-.5)+.146*sin(minor*4.5+edge*.37)*exp(-range*.022);
 trail*=mix(1.,.75,wetness);
 soil=mix(soil,trail,gravel);
 float road=1.-smoothstep(5.258,5.384,major+roadNoise);
 float blacktop=max(road,1.-smoothstep(-.02,.08,other+roadNoise));
 float polish=grain(leg*vec2(.174,.0026)).g;
 float wheel=abs(abs(xx)-2.34);
 float worn=1.-smoothstep(.1,.61,abs(wheel-.87));
 vec3 asphalt=vec3(.277,.277,.275)*(.92+.18*n+.13*(polish-.5)+.28*(micro.g-.5)+.51*rough+worn*.115);
 asphalt+=.16*(grain(p*.303).r-.5);
 asphalt*=1.-.294*wetness;
 float markWidth=clamp(fwidth(xx),.015,.15);
 float stripe=1.-smoothstep(.062,.062+markWidth,abs(major-.139+edge*.015));
 float shoulder=1.-smoothstep(.078,.078+markWidth,abs(major-4.412+edge*.033));
 float junction=max(abs(paved.x),abs(paved.y));
 float gap=smoothstep(5.9,6.42,junction)*smoothstep(.13,.41,micro.r*.43+micro.g*.57);
 vec3 paint=mix(vec3(.929,.663,.096),vec3(.889,.89,.837),shoulder);
 asphalt=mix(asphalt,paint*(.84+.137*micro.g+.196*rough),max(stripe,shoulder)*gap*road*(1.-smoothstep(140.,284.,range)));
 vec3 albedo=mix(soil,asphalt,blacktop);
 diffuseColor.rgb=pow(max(albedo,vec3(.018)),vec3(2.2));
`
const reflected=`
 vec3 toEye=normalize(cameraPosition-worldPos);
 float facing=max(.0,dot(normalize(-toEye.xz),normalize(sunlight.xz)));
 float puddles=smoothstep(.322,.635,n+.26*edge+.19*(micro.g-.5)+.095*(polish-.5));
 float wet=blacktop*wetness*mix(.24,1.19,puddles);
 float fresnel=pow(1.-clamp(toEye.y,0.,1.),4.);
 float glint=pow(facing,42.)*pow(1.-abs(toEye.y-sunlight.y),4.);
 vec3 ref=mix(vec3(.22,.311,.416),vec3(.93,.592,.32),pow(facing,12.));
 outgoingLight+=wet*fresnel*(ref*(.198+rough*.15)+vec3(.642,.438,.25)*glint)*nightTime;
 vec2 delta=p-carPos.xz;
 float behind=dot(delta,faceCar);

 if(other<190.){
   vec2 nearest=vec2(1e4);
   for(int index=0;index<8;index++){
    vec2 dif=p-towns[index];
    if(dot(dif,dif)<dot(nearest,nearest))nearest=dif;
   }
   vec2 pumpZone=abs(nearest-vec2(35.,31.));
   float spill=length(max(pumpZone-vec2(8.,3.),vec2(0.)));
   outgoingLight+=vec3(.335,.247,.111)*exp(-spill*.277)*(1.08-nightTime);
   float glow=0.;
   for(int l=0;l<6;l++){
    float index=float(l);
    float milepost=-148.+index*57.;
    float originZ=p.y-nearest.y;
    vec2 lampD=nearest-vec2((mod(index,2.)-.5)*11.46+bend(originZ+milepost)-bend(originZ),milepost);
    glow+=exp(-dot(lampD,lampD)*.013);
   }
   outgoingLight+=vec3(.241,.166,.081)*glow*(1.-nightTime);
 }
 float across=abs(dot(delta,vec2(-faceCar.y,faceCar.x)));
 float lobe=exp(-abs(across-.87)*(2.9+rough)*1.44);
 if(behind< -2. && behind> -16.)outgoingLight+=vec3(.73,.017,.003)*wet*lobe*exp((behind+2.)*.307);
 if(behind>2.&&behind<52.)outgoingLight+=vec3(.524,.467,.366)*wet*lobe*exp((2.-behind)*.071)*carLamp;
`
// A continuous grid follows the camera. Vertex spacing is finest near the
// vehicle and grows smoothly towards the horizon, keeping slopes continuous.
function grid(){
 const sides=332,c=sides/2,w=sides+1
 const coords=new Float32Array(w*w*3),index=[]
 const v=i=>Math.sign(i)*(.94*Math.abs(i)+7530*(Math.abs(i)/c)**5)
 for(let j=0;j<w;j++)for(let i=0;i<w;i++){
  const k=j*w+i
  coords[k*3]=v(i-c);coords[k*3+2]=v(j-c)
  if(i<sides&&j<sides)index.push(k,k+w,k+1,k+1,k+w,k+w+1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(coords,3));geo.setIndex(index);geo.computeVertexNormals()
 return geo
}
export class Terrain{
 constructor(scene){
  const tracks=canvasTexture(2048,2048,c=>{c.fillStyle='black';c.fillRect(0,0,2048,2048)},false)
  const uniforms={}
  for(const [key,val] of Object.entries({texGrain:terrainMap(),texTrack:tracks,windClock:0,wetness:0,sunlight:vec(),nightTime:1,carPos:vec(),faceCar:new T.Vector2(),carLamp:0,windForce:0}))uniforms[key]={value:val}
  this.uniforms=uniforms;this.tracks=tracks
  const mat=new T.MeshLambertMaterial()
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader=shared+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`vec2 p=position.xz+modelMatrix[3].xz;
     vec3 objectNormal=normalize(vec3(terrainY(p-vec2(.5,0.))-terrainY(p+vec2(.5,0.)),1.,terrainY(p-vec2(0.,.5))-terrainY(p+vec2(0.,.5))));`)
    .replace('#include <begin_vertex>',`vec3 transformed=position;
     transformed.y=terrainY(p);worldPos=vec3(p.x,transformed.y,p.y);`)
   shader.fragmentShader=shared+shader.fragmentShader
    .replace('#include <color_fragment>',landColor)
    .replace('#include <opaque_fragment>',reflected+'\n#include <opaque_fragment>')
  }
  this.mesh=new T.Mesh(grid(),mat)
  this.mesh.frustumCulled=false;this.mesh.receiveShadow=true;scene.add(this.mesh)
  this.grass=this.makeGrass(scene)
 }
 clear(){
  const c=this.tracks.image.getContext('2d');c.fillStyle='black';c.fillRect(0,0,2048,2048)
  this.tracks.needsUpdate=true
 }
 scar(x,z,r){
  const ctx=this.tracks.image.getContext('2d')
  x=x/5+1024;z=z/5+1024;r*=.248
  let g=ctx.createRadialGradient(x,z,0,x,z,r)
  g.addColorStop(0,'#ffffff');g.addColorStop(.61,'#cccccccc');g.addColorStop(1,'#ffffff00')
  ctx.fillStyle=g;ctx.fillRect(x-r,z-r,r*2,r*2)
  this.tracks.needsUpdate=true
 }
 update(eye,session,light,q){
  const u=this.uniforms,p=session.p
  u.windClock.value=session.time;u.wetness.value=session.wet
  u.sunlight.value.copy(light.dir);u.nightTime.value=light.sun
  u.carPos.value.set(p.x,0,p.z);u.faceCar.value.set(sin(p.yaw),-cos(p.yaw))
  u.carLamp.value=p.lights||light.sun<.47?1:0;u.windForce.value=clamp(session.wind.v/90)
  this.mesh.position.set(Math.round(eye.x/2)*2,0,Math.round(eye.z/2)*2)
  this.grass.visible=eye.y-height(eye.x,eye.z)<90
  this.grass.geometry.instanceCount=[11000,23500,39000][q]
 }
 makeGrass(scene){
  const r=rng(19876)
  const geo=new T.InstancedBufferGeometry()
  const pts=[],idx=[],seed=[]
  for(let i=0;i<5;i++){
   const a=r()*PI,dx=sin(a)*.035,dz=cos(a)*.035
   const x=(r()-.5)*.49,z=(r()-.5)*.49
   const k=i*3
   pts.push(x-dx,0,z-dz,x+dx,0,z+dz,x+(r()-.5)*.356,.41+r()*.58,z+(r()-.5)*.352)
   idx.push(k,k+1,k+2)
  }
  for(let i=0;i<39000;i++)seed.push(r(),r(),r(),r())
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4));geo.setIndex(idx)
  geo.instanceCount=39000
  const mat=new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:this.uniforms,
   vertexShader:shared+`
   attribute vec4 seed;
   varying vec3 color;
   void main(){
    float span=seed.z>.79?164.:68.;
    vec2 p=cameraPosition.xz+(fract(seed.xy-cameraPosition.xz/span)-.5)*span;
    float dist=length(p-cameraPosition.xz);
    vec2 roads=roadDist(p);
    float falloff=smoothstep(span*.492,span*.361,dist);
    float edge=smoothstep(5.52,6.77,roads.x)*smoothstep(3.16,4.433,roads.y)*smoothstep(.06,1.7,townRoads(p));
    if(edge*falloff<.02){gl_Position=vec4(0.,0.,-2.,1.);return;}
    float type=cropField(p);
    float cut=texture2D(texTrack,vec2(.5+p.x/10240.,.5-p.y/10240.)).r;
    float meadow=grain(p*.014).g;
    float size=(.26+.54*seed.w)*(.52+meadow)*edge*falloff*(1.-cut);
    size*=mix(1.,.37,smoothstep(.75,.85,type));
    float wind=sin(p.x*.44+p.y*.212+windClock*2.)*.14+windForce*(.68+sin(windClock*4.54+p.x*.15)*.29);
    vec3 loc=vec3(p.x,terrainY(p)-.038,p.y)+position*vec3(.67+.53*dist/32.,size,.67+.53*dist/32.);
    loc.x+=wind*position.y*size;loc.y-=wind*.436*position.y*size;
    vec3 grass=mix(vec3(.549,.527,.211),plantColor(p,type),smoothstep(6.,21.,roads.y));
    color=pow(grass*(.64+.44*position.y+.22*seed.w+.11*meadow),vec3(2.2));
    gl_Position=projectionMatrix*viewMatrix*vec4(loc,1.);
   }`,
   fragmentShader:shared+`
   varying vec3 color;
   void main(){gl_FragColor=vec4(color*(.078+nightTime*(.43+.428*max(.0,sunlight.y)-.23*wetness)),1.);}
   `
  })
  const m=new T.Mesh(geo,mat);m.frustumCulled=false;scene.add(m);return m
 }
}
