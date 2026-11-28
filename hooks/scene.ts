// The backdrop: the person's illustration of a river in a forest at dusk, as
// traced color shapes, with a little life over it. Each time of day lays its own
// light over the picture, each season a faint wash; at dusk and at night
// fireflies drift, and a click sends a few up. In focus mode nothing moves.

import type { Burst, Phase, Saison, Status } from '../types'
import { BILD, BILD_H, BILD_W } from './bild'

export type SceneArgs = {
  phase: Phase
  status: Status
  fokus: boolean
  bursts: readonly Burst[]
  sonne: number
  saison: Saison
  now: number
}

// Each redraw starts the CSS animations again, so every one is given a negative
// delay from the clock: a redraw picks each motion up where it was.
const lock = (t: number, seconds: number, offset = 0): string => `animation-delay:-${((t + offset) % (seconds * 2)).toFixed(2)}s`

// The picture shows as it is by day; the other times of day tint it lightly.
// Nothing darkens the edges: they are where the picture shows beside the chat.
const TIMES: Record<Phase, { tint: string; strength: number; flies: number }> = {
  morgen: { tint: '#ffe3d6', strength: 0.08, flies: 0 },
  tag: { tint: '#000000', strength: 0, flies: 0 },
  abend: { tint: '#1a0f2e', strength: 0.14, flies: 7 },
  nacht: { tint: '#02101a', strength: 0.5, flies: 12 },
}

const SEASONS: Record<Saison, { wash: string; strength: number }> = {
  fruehling: { wash: '#a6e0b0', strength: 0.05 },
  sommer: { wash: '#000000', strength: 0 },
  herbst: { wash: '#e89a4a', strength: 0.04 },
  winter: { wash: '#bcd6f0', strength: 0.07 },
}

// The overlays are placed on a 960 by 540 grid and scaled to the picture.
const K = BILD_W / 960

// The light of a time of day and a season's wash, as rects over a picture of
// any size: what the detailed backdrop lays over its top layer.
export const tints = (phase: Phase, saison: Saison, width: number, height: number): string => {
  const time = TIMES[phase]
  const season = SEASONS[saison]

  return `<rect width="${width}" height="${height}" fill="${time.tint}" opacity="${time.strength}"/><rect width="${width}" height="${height}" fill="${season.wash}" opacity="${season.strength}"/>`
}

// Where fireflies drift: over the dark banks, clear of the bright water.
const FLIES: readonly (readonly [number, number])[] = [
  [150, 300], [770, 250], [260, 420], [850, 380], [90, 180], [690, 150],
  [330, 240], [900, 470], [200, 120], [620, 330], [60, 440], [810, 110],
]

const flies = (t: number, count: number): string =>
  FLIES.slice(0, count)
    .map(([x, y], i) => {
      const seconds = 22 + (i % 3) * 3

      return `<circle class="fly" cx="${(x * K).toFixed(0)}" cy="${(y * K).toFixed(0)}" r="${(2.2 * K).toFixed(1)}" style="animation-duration:${seconds}s;${lock(t, seconds, i * 5)}"/>`
    })
    .join('')

// A soft shimmer on the river where the sky lies on it.
const shimmer = (t: number): string =>
  [
    [480, 300, 60], [500, 345, 80], [470, 390, 100], [510, 440, 120], [490, 490, 140],
  ]
    .map(([x, y, rx], i) => `<ellipse class="shimmer" cx="${((x ?? 0) * K).toFixed(0)}" cy="${((y ?? 0) * K).toFixed(0)}" rx="${((rx ?? 0) * K).toFixed(0)}" ry="${((5 + i * 1.5) * K).toFixed(1)}" fill="url(#shine)" style="${lock(t, 8 + i, i * 2)}"/>`)
    .join('')

const burst = (b: Burst, now: number): string => {
  const age = Math.max(0, (now - b.at) / 1000)

  return Array.from({ length: 7 }, (_, i) => {
    const dx = Math.round(((i - 3) * 9 + ((b.id + i) % 5) * 3) * K)
    const rise = Math.round((70 + ((b.id * 7 + i * 13) % 60)) * K)

    return `<circle class="spark" cx="${(b.x * BILD_W).toFixed(0)}" cy="${(b.y * BILD_H).toFixed(0)}" r="${((1.6 + (i % 3) * 0.4) * K).toFixed(1)}" style="--dx:${dx}px;--dy:-${rise}px;animation-delay:-${(age + i * 0.08).toFixed(2)}s"/>`
  }).join('')
}

export const buildScene = ({ phase, status, fokus, bursts, saison, now }: SceneArgs): string => {
  const time = TIMES[phase]
  const season = SEASONS[saison]
  const t = now / 1000

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BILD_W} ${BILD_H}" preserveAspectRatio="xMidYMid slice" class="${status}${fokus ? ' still' : ''}">
<defs>
<radialGradient id="shine"><stop offset="0" stop-color="#ffd9a8" stop-opacity=".5"/><stop offset="1" stop-color="#ffd9a8" stop-opacity="0"/></radialGradient>
</defs>
<style>
.shimmer{animation:shimmer 9s ease-in-out infinite alternate}
.fly{fill:#ffe9a6;opacity:.7;animation:drift 22s ease-in-out infinite alternate}
.spark{fill:#ffe9a6;opacity:0;animation:rise 3.4s ease-out 1 forwards}
.still *{animation:none !important}
@keyframes shimmer{from{opacity:.15;transform:translateX(-10px)}to{opacity:.7;transform:translateX(12px)}}
@keyframes drift{0%{transform:translate(0,0)}50%{transform:translate(34px,-22px)}100%{transform:translate(-18px,-42px)}}
@keyframes rise{0%{opacity:0;transform:translate(0,0)}12%{opacity:.95}100%{opacity:0;transform:translate(var(--dx),var(--dy))}}
</style>
${BILD}
${fokus || phase === 'nacht' ? '' : shimmer(t)}
<rect width="${BILD_W}" height="${BILD_H}" fill="${time.tint}" opacity="${time.strength}"/>
<rect width="${BILD_W}" height="${BILD_H}" fill="${season.wash}" opacity="${season.strength}"/>
${fokus ? '' : flies(t, time.flies)}
${fokus ? '' : bursts.map(b => burst(b, now)).join('')}
</svg>`
}
