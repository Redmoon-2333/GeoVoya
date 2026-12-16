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
    lighting:new URL(location.href).searchParams.get('lighting'),
    studio(name,quality,recipe){
      const url=new URL('./outdoor-studio.html',location.href)
      url.searchParams.set('scene','valley')
      if(quality==='school')url.searchParams.set('quality','school')
      if(name==='studio' && recipe)url.searchParams.set('recipe',JSON.stringify(recipe))
      else url.searchParams.set('look',name)
      return url.href
    },
    lightChanged(recipe){
      const url=new URL(location.href)
      if(recipe)url.searchParams.set('lighting',recipe)
      else url.searchParams.delete('lighting')
      history.replaceState(history.state,'',url)
    },
    home(){},reader(){},
  }
}
