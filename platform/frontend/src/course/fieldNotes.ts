import { inject, type InjectionKey, type Ref } from 'vue'
import { localState } from '../localState'

export const fieldNotesKey: InjectionKey<Ref<Record<string, string>>> = Symbol('field-notes')

// 卷内活动复用父页面的手记，独立打开的活动从当前账号读取。
export function useFieldNotes() {
  return inject(fieldNotesKey, () => localState<Record<string, string>>('scene-field-notes', {}), true)
}

export const studySites: Record<string, string> = {
  tea: '06', cryptomeria: '08', bamboo: '09', relict: '10',
}

export function entriesAt(notes: Record<string, string>, code: string) {
  return [
    { key: 'tour-' + code, label: '全景观察' },
    { key: code, label: '观察手记' },
    { key: 'topic-' + code, label: '专题草记' },
    { key: 'mail-' + code, label: '山家回信' },
    { key: 'quadrat-' + code, label: '自主样方' },
  ].filter(item => notes[item.key]?.trim()).map(item => ({ ...item, text: notes[item.key]! }))
}
