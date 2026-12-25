import { inject, ref, type InjectionKey, type Ref } from 'vue'

export type FieldMapName = 'reserve' | 'tea' | 'comparison'

// Sites may serve static assets directly. Request teaching layers only from
// the authenticated Worker. Local working copies never enter the Sites bundle.
const sheets: Record<string, () => Promise<string>> = import.meta.env.DEV || import.meta.env.MODE === 'field-study'
  ? import.meta.glob<string>('../../.runtime/field-maps/{reserve,tea,comparison}.html', { query: '?raw', import: 'default' })
  : {}

export function fieldMap(name: FieldMapName) {
  if (import.meta.env.MODE === 'sites-course') {
    return async () => {
      const res = await fetch('/api/v1/field-maps/' + name, { credentials: 'same-origin', cache: 'no-store' })
      if (!res.ok || !res.headers.get('content-type')?.startsWith('text/plain')) throw new Error('Map unavailable')
      return res.text()
    }
  }
  if (location.protocol !== 'file:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return
  return sheets['../../.runtime/field-maps/' + name + '.html']
}

// Share the observation only within this course session.
export const studiedReserveKey: InjectionKey<Ref<boolean>> = Symbol('studiedReserve')
export function useStudiedReserve() {
  return inject(studiedReserveKey, ref(false))
}
