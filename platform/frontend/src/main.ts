import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import './style.css'
import './station.css'
import './course.css'
import './lesson-theme.css'
import './geography.css'
import './story.css'
import './journey.css'
import './xiaomu.css'
import { handleDemoDownload } from './demo'
import StudyLink from './components/StudyLink.vue'
import StudyHeading from './components/StudyHeading.vue'

document.addEventListener('click', handleDemoDownload)

createApp(App).use(createPinia()).use(router)
  .component('StudyLink', StudyLink)
  .component('StudyHeading', StudyHeading)
  .mount('#app')
