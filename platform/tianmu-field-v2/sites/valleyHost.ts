export interface ValleyHost {
  brand:string;ink:string;standalone:boolean;saveKey:string;trail:boolean
  lighting:unknown
  studio:(name:string,quality:string,recipe:unknown)=>string
  lightChanged:(recipe?:string)=>void
  home:()=>void
  reader:()=>void
}

declare const __PUBLIC_TRAIL__:boolean
// No remote accounts, route back to the classroom, uploads or networked guides.
export function useValleyHost():ValleyHost{
  return {
    brand:'',ink:'',trail:__PUBLIC_TRAIL__,standalone:true,saveKey:'geovoya:public-valley-letter-v1',
    lighting:undefined,studio:()=>'',lightChanged(){},home(){},reader(){},
  }
}
