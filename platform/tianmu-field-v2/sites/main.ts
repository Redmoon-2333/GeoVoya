import { createApp } from 'vue'
import ValleyWalk from '../src/pages/ValleyWalk.vue'
import './standalone.css'

const cover=new URL('story/tianmu-dawn.webp',document.baseURI)
document.documentElement.style.setProperty('--valley-dawn','url("'+cover.href+'")')
createApp(ValleyWalk).mount('#app')
