import { Color, MathUtils } from 'three'
import { copyLook, type OutdoorLook } from './looks'

const quantities=[
  'intensity','fill','environment','cloud','distanceFog','mist','shafts',
  'bloom','exposure','occlusion','warmth','wind','wetness','lamps',
] as const
const hues=['beam','sky','horizon','bounce','haze'] as const

function angles([x,y,z]:OutdoorLook['sun']){
  return {yaw:Math.atan2(x,-z),pitch:Math.atan2(Math.max(.12,y),Math.hypot(x,z))}
}

/** Blend colour in linear RGB and take the short path across north. The
 * interpolation can be interrupted by starting again from the current look. */
export function transition(from:OutdoorLook,to:OutdoorLook,seconds:number) {
  const start=copyLook(from),end=copyLook(to),sample=copyLook(start)
  const a=angles(start.sun),b=angles(end.sun)
  const turn=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))
  const colors=hues.map(key=>({key,a:new Color(start[key]),b:new Color(end[key])}))
  const color=new Color()
  let time=0
  return {
    get complete(){return time>=seconds},
    step(dt:number) {
      time+=dt
      if(time>=seconds)return end
      const u=MathUtils.smoothstep(time,0,seconds)
      const yaw=a.yaw+turn*u,pitch=MathUtils.lerp(a.pitch,b.pitch,u)
      sample.sun[0]=Math.sin(yaw)*Math.cos(pitch)
      sample.sun[1]=Math.sin(pitch)
      sample.sun[2]=-Math.cos(yaw)*Math.cos(pitch)
      for(const key of quantities)sample[key]=MathUtils.lerp(start[key],end[key],u)
      for(const pair of colors)sample[pair.key]='#'+color.lerpColors(pair.a,pair.b,u).getHexString()
      return sample
    },
  }
}
