import * as T from 'three'
import {Solid,canvasTexture} from './geometry.js'
import {rng,PI,TAU,sin,cos} from './math.js'
const sides=[-1,1]
const concrete=0xa7a090, metal=0x9ca5a5,white=0xe6e1d7,iron=0x434a4d,wood=0x775336,dark=0x242729,red=0xa83625,glass=0x435768
export function building(type,tint,roof,lite=false){
 const S=new Solid()
 const barn=type==='barn',shop=type==='shop',church=type==='church'
 const w=barn?14:shop?18:church?10:13,d=barn?22:shop?11:church?20:9
 const h=barn?7:shop?7.3:church?7:4.15
 S.box(tint,0,(h-1.6)*.5,0,w,h+1.6,d)
 S.box(concrete,0,-.24,0,w+.18,1.52,d+.18)
 if(shop){
  S.box(iron,0,h,0,w+.36,.43,d+.36)
  S.box(roof,0,h-.68,d/2+.065,w,.783,.164)
  S.box(roof,0,h*.47,d/2+.835,w+.21,.397,1.979,.137)
  S.box(iron,0,h+.576,0,3.985,.886,1.895)
  if(lite)return S
  for(let i=0;i<5;i++){
   S.box(glass,-6.94+i*3.48,1.87,d/2+.065,3.21,2.38,.096)
   S.box(glass,-6.94+i*3.48,5.25,d/2+.065,2.142,1.69,.097)
   S.box(white,-6.94+i*3.48,4.412,d/2+.134,2.232,.119,.23)
  }
  // Service entrance and loading dock give main street a distinct back side.
  for(const a of sides){
   for(let j=0;j<3;j++){
    const z=-3.43+3.46*j
    S.box(white,a*9.047,5.085,z,.12,1.77,2.284)
    S.box(glass,a*9.137,5.09,z,.066,1.498,2.034)
    S.box(iron,a*9.185,5.09,z,.039,1.524,.093)
    S.box(iron,a*9.185,5.09,z,.04,.076,2.042)
   }
   S.box(roof,a*9.065,3.424,0,.183,.254,11)
   S.box(iron,a*9.103,.279,0,.301,.659,11.02)
   S.box(white,a*9.057,1.736,1.016,.134,2.85,1.89)
   S.box(iron,a*9.151,1.708,1.016,.076,2.818,1.549)
   S.box(glass,a*9.199,2.227,1.016,.043,1.487,1.296)
  }
  S.box(iron,2.302,1.849,-5.535,5.05,3.902,.156)
  for(let i=0;i<8;i++)S.box(metal,2.302,.344+i*.406,-5.632,4.809,.371,.095)
  S.box(wood,-4.752,1.64,-5.584,1.718,3.087,.153)
  S.box(roof,-4.752,3.516,-5.917,2.884,.196,1.048)
  S.box(concrete,0,.026,6.879,w+.9,.31,3.83)
  S.box(white,0,1.69,5.661,2.466,3.3,.157)
  S.box(iron,0,1.543,5.785,1.926,2.909,.15)
  return S
 }
 const rise=barn?4.83:church?4.07:2.537,angle=Math.atan2(rise,w*.5)
 for(let s of sides){
  const z=s*d/2
  S.face(tint,[-w/2,h,z],[w/2,h,z],[0,h+rise,z])
  S.box(roof,s*(w*.25+.079),h+rise*.5,0,Math.hypot(w*.5,rise)+.61,.251,d+.82,0,0,-s*angle)
  if(!lite||barn)S.box(white,s*w*.5,h-.103,0,.275,.293,d+.143)
 }
 if(lite)return S
 for(let s of sides){
  for(let q of sides){
   S.box(white,s*w*.5,h*.5,q*d/2,.196,h,.198)
   S.box(white,s*w*.251,h+rise*.5,q*(d/2+.41),Math.hypot(w*.5,rise)+.61,.198,.11,0,0,-s*angle)
  }
  for(let j=0;j<(barn?5:3);j++){
   let z=(j+1)*d/(barn?6:4)-d/2
   S.box(white,s*(w*.5+.047),h*.595,z,.092,church?3.5:1.689,1.46)
   S.box(glass,s*(w*.5+.106),h*.595,z,.057,church?3.18:1.447,1.242)
   S.box(white,s*(w*.5+.141),h*.595,z,.038,church?3.18:1.459,.056)
  }
 }
 if(barn){
  for(let i=-6;i<=6;i++)S.box(0x63251b,i,3.451,d*.5+.025,.081,6.807,.041)
  for(let s of sides){
   S.box(white,0,2.937,s*(d/2+.168),6.561,5.907,.209)
   S.box(red,0,2.79,s*(d/2+.276),6.197,5.578,.157)
   S.box(white,0,2.774,s*(d/2+.38),.167,5.523,.083)
   for(let j of sides)S.box(white,0,2.798,s*(d/2+.393),7.995,.158,.069,0,0,.733*j)
   S.box(white,0,h+1.181,s*(d/2+.143),2.56,2.189,.109)
   S.box(dark,0,h+1.168,s*(d/2+.225),2.26,1.86,.11)
  }
  S.box(tint,0,h+rise+.284,0,2.742,1.586,2.97)
  S.cyl(iron,0,h+rise+1.566,0,2.622,1.366,4,0,PI*.25,0,.012)
 }else{
  S.box(wood,0,1.68,d/2+.137,1.561,2.637,.215)
  S.box(white,0,3.05,d/2+.143,1.804,.153,.296)
  S.box(wood,0,.307,d/2+1.102,7.919,.509,2.297)
  S.box(roof,0,3.395,d/2+1.118,8.707,.254,2.669,.203)
  for(let a of [-3.61,-1.554,1.554,3.61])S.box(white,a,1.86,d/2+1.897,.129,2.743,.133)
  for(let s of sides)for(let k=0;k<2;k++){
   let x=s*(2.589+2.446*k)
   S.box(white,x,2.315,d/2+.029,1.892,1.799,.116)
   S.box(glass,x,2.314,d/2+.112,1.603,1.544,.088)
   S.box(white,x,2.314,d/2+.178,.06,1.542,.058)
   S.box(white,x,2.314,d/2+.174,1.588,.06,.044)
   for(let t of sides)S.box(roof,x+t*.997,2.314,d/2+.127,.253,1.728,.057)
  }
  for(let j=-1;j<2;j++){
   const x=j*3.48
   S.box(white,x,2.39,-d/2-.063,1.892,1.803,.137)
   S.box(glass,x,2.39,-d/2-.146,1.64,1.59,.061)
   S.box(white,x,2.39,-d/2-.204,1.64,.064,.043)
   S.box(white,x,2.39,-d/2-.204,.083,1.621,.043)
  }
  S.box(metal,-3.9,.481,-d/2-.772,1.21,.99,1.114)
  for(let i=0;i<4;i++)S.box(iron,-3.9,.296+i*.155,-d/2-1.339,1.078,.084,.063)
  S.box(0x84442f,w*.27,h+1.033,-2.576,1.303,3.79,1.278)
  if(church){
   S.box(white,0,9.3,d/2-2.37,3.378,8.862,3.772)
   S.cyl(iron,0,17.274,d/2-2.37,2.726,7.227,4,0,.785,0,.025)
   S.box(white,0,21.417,d/2-2.37,.166,2.208,.166)
   S.box(white,0,21.672,d/2-2.37,1.203,.163,.167)
  }
 }
 return S
}
export function station(lite=false){
 const S=new Solid()
 S.box(white,0,5.781,0,24.576,.93,13.128)
 S.box(red,0,6.252,0,24.642,.439,13.278)
 S.box(0xf49b1d,0,5.863,0,24.696,.195,13.28)
 for(let x of [-8,0,8]){
  S.box(metal,x,2.725,0,.61,5.574,.6)
  S.box(concrete,x,.141,0,2.132,.351,6.626)
  for(let s of sides){
   S.box(red,x,1.168,s*1.828,1.284,1.974,.766)
   if(lite)continue
   S.box(white,x,1.694,s*1.828,1.36,1.026,.941)
   S.box(dark,x,1.757,s*1.828,1.406,.557,.717)
   S.cyl(0xffaf20,x,.712,s*2.983,.107,1.202)
   S.box(0xffedcd,x,5.212,s*2.78,1.666,.109,.527)
  }
 }
 return S
}
export function silo(lite=false){
 const S=new Solid()
 S.cyl(metal,0,6.511,0,4.686,15.3,lite?9:20)
 S.cyl(iron,0,15.472,0,4.91,2.758,lite?9:20,0,0,0,.073)
 S.cyl(iron,0,16.912,0,.633,.532)
 if(!lite){
  for(let j=0;j<12;j++)S.cyl(0x858d90,0,1.16+j*1.138,0,4.723,.061,18)
  for(let s of sides)S.cyl(iron,s*.41,7.19,4.862,.045,14.903,6)
  for(let i=0;i<24;i++)S.box(iron,0,.32+i*.606,4.862,.872,.051,.041)
 }
 return S
}
export function waterTower(lite=false){
 const S=new Solid()
 S.cyl(white,0,29.03,0,6.798,6.859,22)
 S.cyl(red,0,29.877,0,6.826,.9,22)
 S.cyl(red,0,28.388,0,6.83,.263,22)
 S.cyl(0xbab9ad,0,23.267,0,.928,4.786,22,0,0,0,7.325)
 S.cyl(iron,0,33.638,0,7.134,2.584,22,0,0,0,.121)
 S.cyl(white,0,10.631,0,1.168,22.386)
 S.cyl(iron,0,36.237,0,.07,3.847)
 for(let j=0;j<6;j++){
  const a=j*PI/3,b=(j+1)*PI/3
  const pt=(a,h)=>[cos(a)*(5.975-h*.052),h,sin(a)*(5.975-h*.052)]
  S.beam(white,pt(a,-1),pt(a,26),.201)
  if(!lite)for(let i=0;i<3;i++){
   S.beam(metal,pt(a,i*8),pt(b,(i+1)*8),.065,4)
   S.beam(metal,pt(b,i*8),pt(a,(i+1)*8),.065,4)
   S.beam(white,pt(a,(i+1)*8),pt(b,(i+1)*8),.076,4)
  }
 }
 return S
}
export function turbine(){
 const S=new Solid()
 S.cyl(white,0,35,0,2.043,72,10,0,0,0,.555)
 S.box(metal,0,71,0,3.116,2.858,6.774)
 S.cyl(white,0,71,3.871,1.894,2.158,10,PI/2)
 return S
}
export function blades(){
 const S=new Solid()
 for(let j=0;j<3;j++){
  let a=j*TAU/3
  S.beam(white,[0,0,0],[sin(a)*29,cos(a)*29,0],1.266,5,.155)
  S.beam(red,[sin(a)*27,cos(a)*27,0],[sin(a)*29,cos(a)*29,0],.321,5,.677)
 }
 return S
}
export function pump(){
 const S=new Solid()
 S.box(iron,0,.25,0,10.92,.687,4.222)
 for(let s of sides)for(let k of sides)S.beam(0x313533,[s*2.289,.486,k*1.521],[0,6.446,k*.514],.204)
 S.box(dark,0,6.502,0,10.285,.566,.676,0,0,-.227)
 S.box(0xb25021,5.101,5.342,0,1.168,3.017,1.462,0,0,-.184)
 S.cyl(iron,5.239,2.507,0,.078,4.936)
 S.box(iron,-4.513,1.587,0,2.493,2.495,2.163)
 S.cyl(0x914328,-4.238,3.548,0,1.553,1.082,14,PI/2)
 S.beam(iron,[-4.238,4.241,0],[-4.238,7.249,0],.143)
 return S
}
export function pole(lite=false){
 const S=new Solid()
 S.cyl(0x66503c,0,4.98,0,.171,11.772,6,0,0,0,.642)
 S.box(wood,0,10.075,0,3.851,.163,.214)
 if(!lite){
  for(let x of [-1.624,0,1.624]){
   S.cyl(dark,x,10.343,0,.084,.44,6);S.cyl(metal,x,10.52,0,.118,.123,7)
  }
  for(let s of sides)S.beam(iron,[s*1.486,10.111,0],[0,8.435,0],.042,5)
  S.cyl(metal,.368,8.614,0,.286,.94,9)
 }
 return S
}
export function simpleCar(color,lite=false){
 const S=new Solid()
 S.box(color,0,.734,0,1.971,.774,4.508)
 S.hull(glass,[[-1.535,.942,1.079,1.096],[-.784,.955,1.019,1.796,.78],[1.401,.959,1.038,1.796,.784],[1.892,.94,1.058,1.174]])
 S.box(color,0,1.821,.293,1.686,.135,2.389)
 for(let s of sides){
  S.box(0xfff0cc,.711*s,.86,-2.269,.421,.234,.046)
  S.box(0xb6130a,.821*s,.777,2.281,.22,.511,.048)
  for(let z of [-1.399,1.453]){
   S.cyl(dark,s*.899,.409,z,.404,.265,lite?6:10,0,0,PI/2)
   if(!lite)S.cyl(metal,s*1.044,.41,z,.251,.057,9,0,0,PI/2)
  }
  if(!lite)S.box(color,s*.888,1.414,.438,.136,.711,.157)
 }
 S.box(iron,0,.777,-2.282,.79,.381,.084)
 S.box(iron,0,.444,2.262,1.92,.173,.124)
 return S
}

// Branching cottonwoods and poplars, painted from a deterministic set of
// branch forks and lit leaf clusters. Each stand uses multiple intersecting planes.
export function treeMaterial(style){
 const random=rng(90+style)
 const map=canvasTexture(512,512,(c,w,h)=>{
  const leaves=[]
  const branch=(x,y,a,l,wide,depth)=>{
   const x1=x+cos(a)*l,y1=y+sin(a)*l
   c.lineWidth=wide;c.strokeStyle=depth>3?'#3c3225':'#3c3724';c.beginPath()
   c.moveTo(x,y);c.lineTo(x1,y1);c.stroke()
   if(depth<=2)leaves.push([x1,y1,depth])
   if(depth>0)for(let i=0;i<3;i++){
    const scale=style===2?.891:1.05
    let theta=a+(i-1)*(.46+random()*.38)*scale+(random()-.5)*.51
    branch(x1,y1,theta,l*(.55+random()*.233),wide*.625,depth-1)
   }
  }
  branch(256,512,-1.571,style===2?151:139,21,5)
  for(let i=0;i<2;i++)branch(256,416,-1.571+(.47+random()*.41)*(i===0?1:-1),103,10,4)
  const palettes=[['#2c3515','#485222','#778438','#a5ab53'],['#253519','#3c5524','#62752d','#9c9b50'],['#393518','#63551c','#908125','#c2ad58']]
  const colors=palettes[style]
  for(let [x,y] of leaves){
   let size=15+random()*26
   for(let j=0;j<68;j++){
    const fx=x+(random()-.5)*size*2,fy=y+(random()-.5)*size*1.6
    const a=4+random()*10
    c.fillStyle=colors[Math.floor(Math.max(0,Math.min(3,random()*1.97+1.38*(1-y/490)+.5*(y-fy)/size+.27)))]
    c.beginPath();c.ellipse(fx,fy,a,a*.676,random()*3.14,0,TAU);c.fill()
   }
  }
 },true)
 const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.47})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.treeWind=mat.userData.wind
  shader.vertexShader='uniform vec2 treeWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   transformed.x+=pow(uv.y,2.)*treeWind.y*(.65*sin(treeWind.x*2.7+instanceMatrix[3].z*.34)+.235*sin(treeWind.x*4.+instanceMatrix[3].x)+1.);
   transformed.z+=pow(uv.y,2.)*treeWind.y*.16*sin(1.7*treeWind.x);
  `)
 }
 mat.userData.wind={value:new T.Vector2()}
 return mat
}
export function treeGeometry(style,lite=false){
 const pos=[],n=[],uv=[],idx=[],w=style===2?3.14:5.332,h=style===2?13.5:10
 const layers=lite?2:4
 for(let j=0;j<layers;j++){
  const a=j*PI/layers,x=cos(a)*w,z=sin(a)*w
  const i=pos.length/3,shift=j%2?.334:0
  pos.push(-x,-.15+shift,-z,x,-.15+shift,z,x,h-shift,z,-x,h-shift,-z)
  for(let k=0;k<4;k++)n.push(0,.962,.27)
  uv.push(0,0,1,0,1,1,0,1);idx.push(i,i+1,i+2,i,i+2,i+3)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
 return g
}
export function board(what){
 const tex=canvasTexture(512,256,(c,w,h)=>{
  const speed=what==='speed',gas=what==='gas',road=what==='road',motel=what==='motel'
  c.fillStyle=gas?'#bc3c24':speed||road?'#eae8d8':motel?'#236674':'#235c43';c.fillRect(0,0,w,h)
  c.strokeStyle=speed||road?'#191f21':'#f2eedd';c.lineWidth=9;c.strokeRect(11,11,w-22,h-22)
  c.fillStyle=c.strokeStyle;c.textAlign='center'
  c.font='900 92px Arial'
  if(what==='stop'){
   c.clearRect(0,0,w,h)
   c.strokeStyle='#fffaec';c.lineWidth=7;c.fillStyle='#be2b19';c.beginPath()
   for(let i=0;i<8;i++){const a=PI*.125+i*PI*.25;c.lineTo(256+252*cos(a),128+124*sin(a))}
   c.closePath();c.fill();c.stroke();c.fillStyle='#fffef9';c.font='900 115px Arial';c.fillText('STOP',256,166,382)
  }else if(speed){
   c.font='bold 54px Arial';c.fillText('SPEED LIMIT',256,74,472)
   c.font='900 158px Arial';c.fillText(' 65 ',256,226)
  }else if(gas){
   c.font='italic 900 110px Arial';c.fillText('FUEL',256,119)
   c.fillStyle='#ffcb52';c.font='bold 101px monospace';c.fillText('3.49',256,222)
  }else if(road){
   c.fillText('NORTH',256,102);c.font='900 134px Arial';c.fillText('US 81',256,223)
  }else if(motel){c.fillText('MOTEL',256,116);c.font='bold 54px Arial';c.fillStyle='#ffc38c';c.fillText('VACANCY',256,196)}
  else{
   c.font='bold 42px Arial';c.fillText('WELCOME TO',256,82)
   c.font='bold 88px Arial';c.fillText(what,256,186,448)
  }
 })
 return new T.MeshLambertMaterial({map:tex,side:T.DoubleSide,alphaTest:.5,emissiveMap:tex,emissive:what==='gas'||what==='motel'?0x999999:0x393939})
}

