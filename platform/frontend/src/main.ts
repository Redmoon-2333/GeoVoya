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

// Start loading the valley alongside the router for direct links, including the shared Site.
const query = location.pathname.startsWith('/woodland') ? location.hash.split('?')[1] : location.search
if (new URLSearchParams(query).get('walk') === '1') {
  void import('./pages/ValleyWalk.vue').catch(() => {})
}

document.addEventListener('click', handleDemoDownload)

createApp(App).use(createPinia()).use(router)
  .component('StudyLink', StudyLink)
  .component('StudyHeading', StudyHeading)
  .mount('#app')
