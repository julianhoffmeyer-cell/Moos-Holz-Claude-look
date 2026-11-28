import type { ThemeColors, ThemeSound, ThemeStyle } from 'claude-code'

import type { Phase, Saison } from '../types'
import { makeColors } from './make-colors.js'

type Hex = `#${string}`

type Grays = {
  surfaces: [Hex, Hex, Hex, Hex]
  text: [Hex, Hex, Hex]
  user: Hex
  edge: Hex
}

// Every phase stays dark: the mornings and days lift the green a little,
// the night sinks it.
// The colors of the picture: the deep green of its shadowed leaves for every
// surface, a brighter leaf green for the person's messages. Night sinks a little.
const DUSK: Grays = {
  surfaces: ['#051a17', '#08221d', '#0b2a24', '#0e302a'],
  text: ['#f3efe4', '#cdd3c6', '#a5b0a3'],
  user: '#14503f',
  edge: '#1b4a3d',
}

const GRAYS: Record<Phase, Grays> = {
  morgen: DUSK,
  tag: DUSK,
  abend: DUSK,
  nacht: { surfaces: ['#031411', '#061b17', '#09221d', '#0c2822'], text: ['#ece8dd', '#c6ccbf', '#9fab9d'], user: '#104435', edge: '#163f34' },
}

const ROLES = { accent: '#f2a468', danger: '#e2685c', success: '#4fb37a', warning: '#f0c452', pro: '#9a88d8' }

export type PhaseLook = { colors: ThemeColors; problems: string[]; style: ThemeStyle }

const lookFor = (phase: Phase): PhaseLook => {
  const g = GRAYS[phase]
  const { theme, problems } = makeColors({
    label: `Moos & Holz (${phase})`,
    id: `moos-und-holz-${phase}`,
    only: 'dark',
    roles: ROLES,
    dark: {
      gray: {
        anchors: {
          'surface-0': g.surfaces[0],
          'surface-1': g.surfaces[1],
          'surface-2': g.surfaces[2],
          'surface-3': g.surfaces[3],
          'text-primary': g.text[0],
          'text-secondary': g.text[1],
          'text-muted': g.text[2],
        },
      },
    },
  })

  const dark = theme.inputs?.dark

  if (dark !== undefined) {
    Object.assign(dark, {
      'bg-user-message': g.user,
      'text-user-message': '#fdeedd',
      'bg-assistant-message': g.surfaces[1],
      'text-assistant-message': g.text[0],
    })
  }

  const style: ThemeStyle = {
    Text: { fontSize: 15, lineHeight: 25, letterSpacing: 0.1 },
    Heading: { fontFamily: ['serif'], fontWeight: 'semibold', color: '#f8ba80', letterSpacing: 0.2 },
    UserMessage: {
      backgroundColor: 'bg-user-message',
      color: 'text-user-message',
      radius: [18, 18, 6, 18],
      borderColor: '#2f8a68',
      borderWidth: 1,
      paddingX: 14,
      paddingY: 10,
      shadow: { y: 2, blur: 10, color: '#00000055' },
    },
    AssistantMessage: {
      // Slightly see-through, so the sunset behind the chat glows through.
      backgroundColor: `${g.surfaces[1]}de`,
      color: 'text-assistant-message',
      radius: 12,
      borderColor: g.edge,
      borderWidth: 1,
      padding: 14,
    },
    // A teal chip for each tool call, the color of the leaves.
    ToolUse: {
      backgroundColor: '#0c3229',
      color: '#dcefe2',
      borderColor: '#256b54',
      borderWidth: 1,
      radius: 6,
      paddingX: 10,
      shadow: { y: 1, blur: 4, color: '#00000055' },
    },
  }

  return { colors: theme, problems, style }
}

export const PHASES: readonly Phase[] = ['morgen', 'tag', 'abend', 'nacht']

export const LOOKS: Record<Phase, PhaseLook> = {
  morgen: lookFor('morgen'),
  tag: lookFor('tag'),
  abend: lookFor('abend'),
  nacht: lookFor('nacht'),
}

export const PHASE_NAMES: Record<Phase, string> = {
  morgen: 'Morgennebel',
  tag: 'Waldlicht',
  abend: 'Laternenabend',
  nacht: 'Kaminnacht',
}

// The hour in Germany: the person writes German, and the container's own
// clock runs on UTC.
export const localHour = (now: number): number => {
  try {
    const text = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(new Date(now))
    const hour = Number.parseInt(text, 10)

    if (Number.isFinite(hour)) {
      return hour
    }
  } catch {
    // No time zone data here: estimate summer time below.
  }

  const date = new Date(now)
  const month = date.getUTCMonth()
  const offset = month >= 3 && month <= 9 ? 2 : 1

  return (date.getUTCHours() + offset) % 24
}

// How far the day has come, from 0 at five in the morning to 1 at eleven at
// night: where the backdrop's light stands.
export const dayProgress = (now: number): number => {
  const hours = localHour(now) + new Date(now).getUTCMinutes() / 60

  return Math.min(1, Math.max(0, (hours - 5) / 18))
}

export const seasonAt = (now: number): Saison => {
  const month = new Date(now).getUTCMonth()

  return month >= 2 && month <= 4 ? 'fruehling' : month >= 5 && month <= 7 ? 'sommer' : month >= 8 && month <= 10 ? 'herbst' : 'winter'
}

export const SEASON_NAMES: Record<Saison, string> = { fruehling: 'Frühling', sommer: 'Sommer', herbst: 'Herbst', winter: 'Winter' }

export const greeting = (hour: number): string =>
  hour >= 5 && hour < 11 ? 'Guten Morgen' : hour >= 11 && hour < 18 ? 'Guten Tag' : hour >= 18 && hour < 23 ? 'Guten Abend' : 'Gute Nacht'

export const phaseAt = (hour: number): Phase => {
  if (hour >= 5 && hour < 10) {
    return 'morgen'
  }

  if (hour >= 10 && hour < 17) {
    return 'tag'
  }

  if (hour >= 17 && hour < 22) {
    return 'abend'
  }

  return 'nacht'
}

// A low fire: a soft rumble with sparse crackle, and small wooden notes.
export const soundFor = (fokus: boolean): ThemeSound => ({
  ...(fokus
    ? {}
    : {
        ambience: {
          layers: [
            { wave: 'brown', drone: true, gain: 0.1, filter: { type: 'lowpass', hz: 420 } },
            { wave: 'crackle', scatter: 1.1, gain: 0.16, release: 0.08, pan: -0.2 },
            { wave: 'crackle', scatter: 0.4, gain: 0.12, release: 0.12, pan: 0.3 },
          ],
          reverb: 0.1,
        },
      }),
  cues: {
    send: { layers: [{ wave: 'triangle', notes: ['G4'], gain: 0.22, release: 0.22, filter: { type: 'lowpass', hz: 1600 } }] },
    done: {
      layers: [{ wave: 'triangle', notes: ['C5', 'E5', 'G5'], step: 0.1, gain: 0.3, release: 0.6, filter: { type: 'lowpass', hz: 2000 } }],
      reverb: 0.2,
    },
    ask: {
      layers: [{ wave: 'triangle', notes: ['E5', 'A5'], step: 0.14, gain: 0.3, release: 0.5, filter: { type: 'lowpass', hz: 2200 } }],
      reverb: 0.15,
    },
    error: { layers: [{ wave: 'sine', notes: ['E3', 'C3'], step: 0.18, gain: 0.3, release: 0.5 }] },
  },
})
