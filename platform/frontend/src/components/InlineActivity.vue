<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { provideActivity, type ActivityId } from '../inlineStudy'
import MethodsPage from '../pages/MethodsPage.vue'
import ExplorePage from '../pages/ExplorePage.vue'
import InquiryPage from '../pages/InquiryPage.vue'
import OutcomesPage from '../pages/OutcomesPage.vue'
import FeedbackPage from '../pages/FeedbackPage.vue'
import ArchivePage from '../pages/ArchivePage.vue'
import LibraryPage from '../pages/LibraryPage.vue'

const props = defineProps<{ activity: ActivityId }>()
const { study } = provideActivity(props.activity)
const host = ref<HTMLElement>()
const components = {
  methods: MethodsPage,
  explore: ExplorePage,
  tianmu: defineAsyncComponent(() => import('../pages/GeographyPage.vue')),
  quadrat: defineAsyncComponent(() => import('../pages/QuadratPage.vue')),
  atlas: defineAsyncComponent(() => import('../pages/GeographyPage.vue')),
  inquiry: InquiryPage,
  outcomes: OutcomesPage,
  feedback: FeedbackPage,
  archive: ArchivePage,
  library: LibraryPage,
}
let observer: IntersectionObserver | undefined
onMounted(() => {
  observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) study.activate(props.activity)
  }, { rootMargin: '-25% 0px -45% 0px' })
  if (host.value) observer.observe(host.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="host" class="inline-activity" :data-activity="activity" @focusin.capture="study.activate(activity)" @click.capture="study.activate(activity)">
    <component :is="components[activity]" />
  </div>
</template>
