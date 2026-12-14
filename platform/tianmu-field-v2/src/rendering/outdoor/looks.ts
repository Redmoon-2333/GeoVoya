/** A portable lighting recipe. Distances are metres, RGB hex values are sRGB. */
export interface OutdoorLook {
  sun: [number, number, number]
  beam: string
  intensity: number
  sky: string
  horizon: string
  bounce: string
  fill: number
  environment: number
  cloud: number
  haze: string
  /** Far-field extinction per metre and low mist above the local ground datum. */
  distanceFog: number
  mist: number
  shafts: number
  bloom: number
  exposure: number
  occlusion: number
  warmth: number
  wind: number
  wetness: number
  lamps: number
}

export const looks = {
  dawn: {
    sun: [-.59,.56,-.75], beam:'#ffe0a5', intensity: 6.4, sky:'#69aee1', horizon:'#fce3b1',
    bounce:'#b6ab87', fill: 1.31, environment: .29, cloud: .32,
    haze:'#82aab7', distanceFog:.0092, mist:.39, shafts:.80, bloom:.57,
    exposure:1.015, occlusion:.94, warmth:.18, wind:.86, wetness:.29, lamps:1.05,
  },
  rain: {
    sun: [.14,.72,-.53], beam:'#e1eeff', intensity: 1.95, sky:'#84a7b8', horizon:'#d4ece8',
    bounce:'#9aa38d', fill: 1.85, environment:.47, cloud:.94,
    haze:'#adcbca', distanceFog:.012, mist:1.30, shafts:.26, bloom:.48,
    exposure:1.08, occlusion:.94, warmth:-.16, wind:.55, wetness:1, lamps:1.45,
  },
  sunset: {
    sun: [.77,.31,-.64], beam:'#ffb16a', intensity:7.3, sky:'#757fb6', horizon:'#ffaf79',
    bounce:'#d28b76', fill:1.28, environment:.19, cloud:.46,
    haze:'#c39d9d', distanceFog:.0096, mist:.47, shafts:1.28, bloom:.96,
    exposure:1.16, occlusion:.78, warmth:.48, wind:1.18, wetness:.41, lamps:1.85,
  },
} satisfies Record<string,OutdoorLook>

export type LookName = keyof typeof looks
export const lookNames: Record<LookName,string> = { dawn: '林间晨光', rain: '雨后青岚', sunset: '落日余晖' }
export function isLookName(value: unknown): value is LookName {
  return typeof value === 'string' && Object.hasOwn(looks,value)
}

/** Avoid sharing mutable vectors or arrays between scenes, exports and presets. */
export function copyLook(look: OutdoorLook): OutdoorLook {
  return { ...look, sun: [...look.sun] }
}

/** Decode a saved recipe without accepting arbitrary shader settings or URLs. */
export function readLook(value:unknown):OutdoorLook {
  if(!value || typeof value!=='object')throw new Error('光照参数格式不正确')
  const raw=value as Record<string,unknown>
  const invalid=(name:string):never=>{throw new Error('无法读取光照参数 '+name)}
  function number(key:string,min:number,max:number) {
    const n=raw[key]
    return typeof n==='number' && Number.isFinite(n) && n>=min && n<=max?n:invalid(key)
  }
  function color(key:string) {
    const text=raw[key]
    return typeof text==='string' && /^#[0-9a-f]{6}$/i.test(text)?text:invalid(key)
  }
  const sun=raw.sun
  if(!Array.isArray(sun)||sun.length!==3||sun.some(n=>!Number.isFinite(n)||Math.abs(n)>1)||sun[1]<.12)
    return invalid('sun')
  return {
    sun:[sun[0],sun[1],sun[2]],beam:color('beam'),sky:color('sky'),horizon:color('horizon'),
    bounce:color('bounce'),haze:color('haze'),intensity:number('intensity',0,20),
    fill:number('fill',0,6),environment:number('environment',0,3),cloud:number('cloud',0,1),
    distanceFog:number('distanceFog',0,.1),mist:number('mist',0,2),shafts:number('shafts',0,2),
    bloom:number('bloom',0,2),exposure:number('exposure',.45,1.8),occlusion:number('occlusion',0,2),
    warmth:number('warmth',-1,1),wind:number('wind',0,4),wetness:number('wetness',0,1),lamps:number('lamps',0,5),
  }
}

/** Optional URL override. Malformed or oversized input falls back to the
 * user's current choice, never to a partial set of shader uniforms. */
export function decodeLook(raw:unknown):OutdoorLook|undefined {
  if(typeof raw!=='string'||raw.length>2048)return
  try {return readLook(JSON.parse(raw))} catch {return}
}
