import { computed, inject, nextTick, onBeforeUnmount, provide, ref, shallowReactive, watch, type InjectionKey } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter, type RouteLocationNormalizedLoaded, type RouteLocationRaw, type Router } from 'vue-router'
import { rememberStudyLocation } from './modules'

export const activityPaths = {
  methods: '/methods',
  explore: '/explore',
  tianmu: '/geography/tianmu',
  atlas: '/geography/atlas',
  inquiry: '/inquiry',
  outcomes: '/outcomes',
  feedback: '/feedback',
  archive: '/archive',
  library: '/library',
} as const

export type ActivityId = keyof typeof activityPaths
type GuardLocation = Pick<RouteLocationNormalizedLoaded, 'path' | 'fullPath' | 'query' | 'hash'>
type ActivityGuard = (to: GuardLocation, from: GuardLocation) => boolean | void | Promise<boolean | void>
type ActivityScope = {
  id: ActivityId
  route: RouteLocationNormalizedLoaded
  updates: Set<ActivityGuard>
  leaves: Set<ActivityGuard>
}

const studyKey: InjectionKey<ReturnType<typeof provideInlineStudy>> = Symbol('inline-study')
const activityKey: InjectionKey<ActivityScope> = Symbol('study-activity')

export function activityAnchor(id: ActivityId) {
  if (id === 'tianmu' || id === 'atlas') return '#activity-explore'
  if (id === 'archive' || id === 'library') return '#activity-tools'
  return `#activity-${id}`
}

export function isCourseOverview(route: Pick<RouteLocationNormalizedLoaded, 'path' | 'query' | 'hash'>) {
  return route.path === '/' && (route.query.view === 'course' || !!route.query.study || /^#(?:scene-|chapter-|activity-|story-|mountain-|module-tools$|field-journal$|reflection-text$|current-task$)/.test(route.hash))
}

function activityForPath(path: string) {
  return (Object.keys(activityPaths) as ActivityId[]).find(id => activityPaths[id] === path)
}

export function expeditionActivity(value: unknown): ActivityId | undefined {
  return typeof value === 'string' && Object.hasOwn(activityPaths, value) ? value as ActivityId : undefined
}

export function expeditionActivityPath(path: string) { return activityForPath(path) }

function chapterFor(id: ActivityId) {
  if (id === 'tianmu' || id === 'atlas') return 'explore'
  if (id === 'archive' || id === 'library') return 'tools'
  return id
}

// Each embedded activity keeps the route state its existing components expect.
// Only the active activity is mirrored to the document URL for refresh and history.
export function provideInlineStudy() {
  const router = useRouter()
  const route = useRoute()
  const active = ref<ActivityId>()
  const spatial = ref<ActivityId>('explore')
  const tool = ref<ActivityId>('archive')
  const scopes = new Map<ActivityId, ActivityScope>()
  const inExpedition = computed(() => route.path === '/' && !!expeditionActivity(route.query.work))
  const enabled = computed(() => isCourseOverview(route) || inExpedition.value)

  function scope(id: ActivityId) {
    let value = scopes.get(id)
    if (!value) {
      value = {
        id,
        route: shallowReactive({ ...router.resolve(activityPaths[id]) }) as RouteLocationNormalizedLoaded,
        updates: new Set(),
        leaves: new Set(),
      }
      scopes.set(id, value)
    }
    return value
  }

  function selectActivity(id: ActivityId) {
    active.value = id
    if (chapterFor(id) === 'explore') spatial.value = id
    if (chapterFor(id) === 'tools') tool.value = id
  }

  function activate(id: ActivityId) {
    selectActivity(id)
  }

  function resolve(to: RouteLocationRaw, from?: ActivityId) {
    const resolved = router.resolve(to, from ? scope(from).route : route)
    const destination = enabled.value && route.query.demo
      ? router.resolve({ ...resolved, query: { demo: route.query.demo, ...resolved.query } })
      : resolved
    if (destination.path === '/geography') return router.resolve({ ...destination, path: '/geography/tianmu' })
    if (destination.path === '/archive' && ['board', 'workbench'].includes(String(destination.query.tab))) {
      return router.resolve({ ...destination, path: '/inquiry' })
    }
    return destination
  }

  function locationFor(destination: ReturnType<Router['resolve']>, id: ActivityId, hash = destination.hash || activityAnchor(id)) {
    if (inExpedition.value) {
      const { work: _work, stop: _stop, study: _study, ...query } = destination.query
      return { path: '/', query: { ...query, demo: route.query.demo, stop: route.query.stop, work: id }, hash: '' }
    }
    return {
      path: '/',
      query: { ...(route.query.demo ? { demo: route.query.demo } : {}), ...destination.query, study: id },
      hash,
    }
  }

  function href(to: RouteLocationRaw, from?: ActivityId) {
    const destination = resolve(to, from)
    const id = activityForPath(destination.path)
    return enabled.value && id ? router.resolve(locationFor(destination, id)).href : destination.href
  }

  async function allowed(guards: Set<ActivityGuard>, to: GuardLocation, from: GuardLocation) {
    for (const guard of guards) {
      if (await guard(to, from) === false) return false
    }
    return true
  }

  async function canChangeActivity(id: ActivityId, destination: GuardLocation) {
    const target = scope(id)
    if (destination.fullPath !== target.route.fullPath && !await allowed(target.updates, destination, target.route)) return false
    const chapter = chapterFor(id)
    const previous = chapter === 'explore' ? scope(spatial.value) : chapter === 'tools' ? scope(tool.value) : undefined
    return !previous || previous.id === id || await allowed(previous.leaves, destination, previous.route)
  }

  async function navigate(to: RouteLocationRaw, from?: ActivityId, replace = false) {
    if (!enabled.value) return replace ? router.replace(to) : router.push(to)
    const destination = resolve(to, from)
    const id = activityForPath(destination.path)
    if (!id) {
      const result = await (replace ? router.replace(to) : router.push(to))
      if (destination.path === '/' && !destination.hash) window.scrollTo({ top: 0 })
      return result
    }

    if (inExpedition.value) {
      const result = await (replace ? router.replace(locationFor(destination, id)) : router.push(locationFor(destination, id)))
      if (!result && destination.hash) {
        await nextTick()
        document.getElementById(destination.hash.slice(1))?.scrollIntoView({ block: 'nearest' })
      }
      return result
    }

    if (!await canChangeActivity(id, destination)) return
    const target = scope(id)
    Object.assign(target.route, destination)
    // Initial state restoration in an unvisited section must not move the reader.
    if (replace && from === id && active.value !== id) return
    const localUpdate = replace && from === id
    activate(id)
    rememberStudyLocation(target.route.fullPath)
    const targetLocation = locationFor(destination, id)
    const result = await (replace ? router.replace(targetLocation) : router.push(targetLocation))
    await nextTick()
    if (!localUpdate) document.getElementById((destination.hash || activityAnchor(id)).slice(1))?.scrollIntoView({ block: 'start' })
    return result
  }

  watch(() => route.fullPath, () => {
    const id = route.query.work ?? route.query.study
    if (!enabled.value || typeof id !== 'string' || !Object.hasOwn(activityPaths, id)) return
    const activity = id as ActivityId
    const { study: _study, work: _work, stop: _stop, ...query } = route.query
    const destination = router.resolve({ path: activityPaths[activity], query })
    Object.assign(scope(activity).route, destination)
    selectActivity(activity)
    if (inExpedition.value) rememberStudyLocation(destination.fullPath)
  }, { immediate: true })

  const removeGuard = router.beforeEach(async (to, from) => {
    if (from.path !== '/') return
    const currentWork = expeditionActivity(from.query.work)
    const nextWork = to.path === '/' ? expeditionActivity(to.query.work) : undefined
    if (currentWork || nextWork) {
      if (currentWork && currentWork !== nextWork && !await allowed(scope(currentWork).leaves, to, scope(currentWork).route)) return false
      if (!nextWork) return true
      const { work: _work, stop: _stop, ...query } = to.query
      const destination = router.resolve({ path: activityPaths[nextWork], query })
      const target = scope(nextWork)
      return destination.fullPath === target.route.fullPath || allowed(target.updates, destination, target.route)
    }
    if (to.path === '/') {
      const id = to.query.study
      if (typeof id !== 'string' || !Object.hasOwn(activityPaths, id)) return
      const { study: _study, ...query } = to.query
      const destination = router.resolve({ path: activityPaths[id as ActivityId], query })
      return canChangeActivity(id as ActivityId, destination)
    }
    for (const value of scopes.values()) {
      if (!await allowed(value.leaves, to, value.route)) return false
    }
  })
  onBeforeUnmount(removeGuard)

  const currentPath = computed(() => enabled.value && active.value ? scope(active.value).route.path : route.path)
  const value = { enabled, active, spatial, tool, currentPath, scope, activate, href, navigate }
  provide(studyKey, value)
  return value
}

export function useInlineStudy() {
  return inject(studyKey, undefined)
}

export function provideActivity(id: ActivityId) {
  const study = useInlineStudy()!
  const scope = study.scope(id)
  provide(activityKey, scope)
  return { study, scope }
}

export function useActivityScope() { return inject(activityKey, undefined) }

export function useActivityRoute() {
  return useActivityScope()?.route || useRoute()
}

export function useActivityRouter() {
  const scope = inject(activityKey, undefined)
  const study = useInlineStudy()
  if (!scope || !study) return useRouter()
  return {
    push: (to: RouteLocationRaw) => study.navigate(to, scope.id),
    replace: (to: RouteLocationRaw) => study.navigate(to, scope.id, true),
  }
}

function registerGuard(kind: 'updates' | 'leaves', guard: ActivityGuard) {
  const scope = inject(activityKey, undefined)
  if (!scope) {
    if (kind === 'updates') onBeforeRouteUpdate(guard)
    else onBeforeRouteLeave(guard)
    return
  }
  scope[kind].add(guard)
  onBeforeUnmount(() => scope[kind].delete(guard))
}

export function onBeforeActivityUpdate(guard: ActivityGuard) { registerGuard('updates', guard) }
export function onBeforeActivityLeave(guard: ActivityGuard) { registerGuard('leaves', guard) }
