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
import './xiaomu.css'
import './field-guide.css'
import { handleDemoDownload } from './demo'
import StudyLink from './components/StudyLink.vue'
import StudyHeading from './components/StudyHeading.vue'

document.addEventListener('click', handleDemoDownload)

createApp(App).use(createPinia()).use(router)
  .component('StudyLink', StudyLink)
  .component('StudyHeading', StudyHeading)
  .mount('#app')

if (document.documentElement.classList.contains('course-unrolling')) {
  void router.isReady().then(() => requestAnimationFrame(() => {
    document.documentElement.classList.add('course-ready')
    setTimeout(() => document.documentElement.classList.remove('course-ready', 'course-unrolling'), 900)
  }))
}
