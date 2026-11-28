export type Phase = 'morgen' | 'tag' | 'abend' | 'nacht'

export type Saison = 'fruehling' | 'sommer' | 'herbst' | 'winter'

/** What Claude is doing, as the backdrop and the status row show it. */
export type Status = 'ruhig' | 'arbeitet' | 'fehler'

/** A handful of fireflies that rise where the person clicked the backdrop. */
export type Burst = { id: number; x: number; y: number; at: number }

/** How the last turn went, for the status row. */
export type Last = { seconds: number; ok: boolean }

declare module 'claude-code' {
  interface PluginState {
    'moos-und-holz': {
      phase: Phase
      status: Status
      fokus: boolean
      detail: boolean
      bursts: Burst[]
      sonne: number
      saison: Saison
      timerEnde: number
      rest: number
      name: string
      wort: string
      sekunden: number
      last: Last | null
    }
  }
}
