import type { InjectionKey } from 'vue'

export interface JourneyObservation {
  stop: number
  confirmed: boolean
}

export const observeJourneyKey: InjectionKey<(observation: JourneyObservation) => void> = Symbol('journey observation')
