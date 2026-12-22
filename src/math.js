export const { PI, sin, cos, abs, atan2, hypot, min, max, sqrt, floor, round, exp, pow } = Math
export const TAU=2*PI, RAD=PI/180
export const clamp=(n,lo=0,hi=1)=>max(lo,min(hi,n))
export const mix=(a,b,f)=>a+(b-a)*f
export const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const damping=(s,dt)=>1-exp(-s*dt)
export const wrap=a=>atan2(sin(a),cos(a))
export const degrees=a=>(round(a/RAD)%360+360)%360
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const bearing=(a,b)=>atan2(b.x-a.x,a.z-b.z)
export const dirs=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ']
export const dir=a=>dirs[round(degrees(a)/45)%8]
export const meters=n=>n<1000?round(n)+' м':(n/1000).toFixed(1).replace('.',',')+' км'
export const usd=n=>'$'+round(n).toLocaleString('ru-RU')
export function rng(seed){
 return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
export const choose=(arr,r=Math.random)=>arr[floor(r()*arr.length)]
