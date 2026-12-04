import type { InjectionKey } from 'vue'

export interface JourneyObservation {
  stop: number
  confirmed: boolean
  intro: boolean
  prompt: string
}

export const observeJourneyKey: InjectionKey<(observation: JourneyObservation) => void> = Symbol('journey observation')

export interface ForestAnchor { x: number; y: number }

export const lookAtFeatureKey: InjectionKey<(location: { scene: string; offset: number }) => void> = Symbol('journey feature')
