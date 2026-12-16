import { createApp, h } from 'vue'
import { createRouter, createWebHashHistory, RouterView } from 'vue-router'
import Game from './Game.vue'
import { loadSave } from './save'

async function start(){
  await loadSave()
  const router=createRouter({history:createWebHashHistory(),routes:[{path:'/',component:Game},{path:'/:rest(.*)*',redirect:'/'}]})
  const app=createApp({render:()=>h(RouterView)}).use(router)
  await router.isReady()
  app.mount('#trail')
}
void start()
