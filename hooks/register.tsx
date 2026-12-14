import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs, Timer } from 'claude-code'

import type { Burst, Last, Phase, Saison, Status } from '../types'
import { LOOKS, PHASE_NAMES, PHASES, SEASON_NAMES, dayProgress, greeting, localHour, phaseAt, seasonAt, soundFor } from './look'
import { DETAIL, DETAIL_DARK, DETAIL_H, DETAIL_W } from './detail'
import { buildScene, tints } from './scene'

const phase = atom({ plugin: 'moos-und-holz', key: 'phase' } as const, 'abend' as Phase)
const status = atom({ plugin: 'moos-und-holz', key: 'status' } as const, 'ruhig' as Status)
const fokus = atom({ plugin: 'moos-und-holz', key: 'fokus' } as const, false)
const detail = atom({ plugin: 'moos-und-holz', key: 'detail' } as const, false)
const bursts = atom({ plugin: 'moos-und-holz', key: 'bursts' } as const, [] as Burst[])
const sekunden = atom({ plugin: 'moos-und-holz', key: 'sekunden' } as const, 0)
const last = atom({ plugin: 'moos-und-holz', key: 'last' } as const, null as Last | null)
const sonne = atom({ plugin: 'moos-und-holz', key: 'sonne' } as const, 0.5)
const saison = atom({ plugin: 'moos-und-holz', key: 'saison' } as const, 'sommer' as Saison)
const timerEnde = atom({ plugin: 'moos-und-holz', key: 'timerEnde' } as const, 0)
const rest = atom({ plugin: 'moos-und-holz', key: 'rest' } as const, 0)
const name = atom({ plugin: 'moos-und-holz', key: 'name' } as const, '')
const wort = atom({ plugin: 'moos-und-holz', key: 'wort' } as const, 'Clauding')

// What the status row calls a working Claude: one for each turn, in turn.
const WORTE = ['Clauding', 'Claude tüftelt', 'Claude schnitzt', 'Clauding', 'Claude werkelt', 'Claude heckt was aus', 'Clauding', 'Claude schürt das Feuer']

// What the app's own working line says while it has no words of its own: what
// Claude is really doing in that moment, told briefly and with a wink to the woods.
const WALD: Record<string, readonly string[]> = {
  thinking: [
    'Denkt nach: plant die nächsten Schritte, bevor es loslegt',
    'Denkt nach: wägt ab, welcher Weg durchs Dickicht der beste ist',
    'Denkt nach: prüft die eigene Idee auf morsche Stellen',
  ],
  requesting: [
    'Wartet auf das Modell: deine Nachricht ist unterwegs',
    'Wartet auf das Modell: der Ruf ist raus, gleich kommt das Echo',
  ],
  'tool-use': [
    'Benutzt ein Werkzeug: liest, sucht oder führt etwas aus',
    'Benutzt ein Werkzeug: holt sich, was es zum Weiterbauen braucht',
  ],
  'tool-input': [
    'Bereitet ein Werkzeug vor: legt fest, was genau es tun soll',
    'Bereitet ein Werkzeug vor: schärft die Axt vor dem Schlag',
  ],
  responding: [
    'Schreibt die Antwort: Wort für Wort, so wie du sie gleich liest',
    'Schreibt die Antwort: bringt die Ernte ein',
  ],
}

const SAISONS: Record<string, Saison | 'auto'> = {
  auto: 'auto',
  frühling: 'fruehling',
  fruehling: 'fruehling',
  sommer: 'sommer',
  herbst: 'herbst',
  winter: 'winter',
}
const SAISON_KEY = 'jahreszeit'
const NAME_KEY = 'name'

const PANE = 'moos-und-holz'
const PANE_TITLE = 'Moos & Holz'

// What the person chose with /holz: a time of day, or `auto` to follow the
// clock; and whether focus mode is on. Both are kept across sessions.
type Choice = Phase | 'auto'
const CHOICE_KEY = 'wahl'
const FOKUS_KEY = 'fokus'
// Whether the backdrop is the picture in full detail, in layers. An experiment:
// off unless the person turned it on, since an app may not draw the layers.
const DETAIL_KEY = 'detail'

const ALIASES: Record<string, Choice> = {
  auto: 'auto',
  automatisch: 'auto',
  morgen: 'morgen',
  morgens: 'morgen',
  morgennebel: 'morgen',
  tag: 'tag',
  tags: 'tag',
  mittag: 'tag',
  waldlicht: 'tag',
  abend: 'abend',
  abends: 'abend',
  laterne: 'abend',
  laternenabend: 'abend',
  nacht: 'nacht',
  nachts: 'nacht',
  kamin: 'nacht',
  kaminnacht: 'nacht',
}

const readChoice = async ($: EngineInterface): Promise<Choice> => {
  const stored = await $.store.get(CHOICE_KEY)

  return typeof stored === 'string' && stored in ALIASES ? (ALIASES[stored] ?? 'auto') : 'auto'
}

const resolvePhase = async ($: EngineInterface, choice: Choice): Promise<Phase> =>
  choice === 'auto' ? phaseAt(localHour(await $.clock.now())) : choice

const themeFor = (p: Phase): ThemeSetArgs => ({
  colors: LOOKS[p].colors,
  overrideColorScheme: 'dark',
  backdrop: { scene: `moos-${p}`, glass: { blur: 0, tint: '#051a17', opacity: 0.5 } },
})

let shown: string | undefined

// Sets the whole look for a time of day. A build that takes no `sound` or no
// `style` refuses the whole set, so each is dropped in turn.
const apply = async ($: EngineInterface, p: Phase, isFokus: boolean): Promise<void> => {
  const key = `${p}:${isFokus}`

  if (shown === key) {
    return
  }
  shown = key
  await update($, phase, () => p)
  await update($, fokus, () => isFokus)

  const look = LOOKS[p]
  const unpainted = look.problems.find(line => line.startsWith("Desktop won't paint"))

  if (unpainted !== undefined) {
    $.ui.log(unpainted)
  }

  const base = themeFor(p)
  const tries: ThemeSetArgs[] = [{ ...base, style: look.style, sound: soundFor(isFokus) }, { ...base, style: look.style }, base]

  for (const attempt of tries) {
    try {
      const set = await $.theme.set(attempt)

      // Not drawn (e.g. no desktop or mobile app attached yet): note it in the
      // log only, so the status line stays empty.
      if (!set.isDrawn) {
        $.ui.log(set.reason)
      }

      return
    } catch (error) {
      $.ui.log(String(error))
    }
  }
}

const refresh = async ($: EngineInterface): Promise<Phase> => {
  const p = await resolvePhase($, await readChoice($))
  await apply($, p, (await $.store.get(FOKUS_KEY)) === true)
  const isDetailed = (await $.store.get(DETAIL_KEY)) === true
  await update($, detail, () => isDetailed)

  // Where the light stands today, and the season's wash.
  const now = await $.clock.now()
  const stored = await $.store.get(SAISON_KEY)
  const chosen = typeof stored === 'string' ? SAISONS[stored] : undefined
  const season = chosen === undefined || chosen === 'auto' ? seasonAt(now) : chosen
  const progress = Math.round(dayProgress(now) * 50) / 50
  const called = await $.store.get(NAME_KEY)

  await update($, sonne, () => progress)
  await update($, saison, () => season)
  await update($, name, () => (typeof called === 'string' ? called : ''))

  return p
}

const startTimer = async ($: EngineInterface, minutes: number): Promise<void> => {
  const end = (await $.clock.now()) + minutes * 60_000

  await update($, timerEnde, () => end)
  await update($, rest, () => minutes)
  focusTimer?.cancel()
  focusTimer = $.clock.every(15_000, () => {
    void (async () => {
      const left = Math.ceil((end - (await $.clock.now())) / 60_000)

      if (left <= 0) {
        await stopTimer($)
        $.ui.toast('Fokuszeit vorbei. Zeit für eine Pause am Feuer.', { timeoutMs: 12_000 })
      } else {
        await update($, rest, () => left)
      }
    })()
  })
}

const stopTimer = async ($: EngineInterface): Promise<void> => {
  focusTimer?.cancel()
  focusTimer = undefined
  await update($, timerEnde, () => 0)
  await update($, rest, () => 0)
}

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

let dayTimer: Timer | undefined
let turnTimer: Timer | undefined
let errorTimer: Timer | undefined
let focusTimer: Timer | undefined
let turns = 0
let startedAt = 0
let nextBurst = 1

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'holz',
      description: 'Moos & Holz: Tageszeit (morgen, tag, abend, nacht, auto), fokus, detail, timer <Minuten>, jahreszeit, name, panel',
    })

    shown = undefined
    await update($, status, () => 'ruhig')
    await update($, bursts, () => [])
    await refresh($)

    // Follow the clock: look again every five minutes.
    dayTimer?.cancel()
    dayTimer = $.clock.every(5 * 60 * 1000, () => {
      void refresh($)
    })

    return next(e)
  })

  on('command.run', { command: 'holz' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()
    const list = PHASES.map(p => `${p} (${PHASE_NAMES[p]})`).join(', ')
    const help = `Tageszeit: ${list}, oder auto. Außerdem: fokus (alles Bewegte an/aus), detail (Versuch: Bild in voller Detailstufe an/aus), timer 25 (Fokuszeit in Minuten, timer aus), jahreszeit herbst (oder frühling, sommer, winter, auto), name Alex (für die Begrüßung) und panel (Seitenleiste).`

    if (word === '') {
      const choice = await readChoice($)
      const now = await read($, phase)
      const isFokus = await read($, fokus)

      return {
        text: `Moos & Holz zeigt gerade ${PHASE_NAMES[now]}${choice === 'auto' ? ', automatisch nach Uhrzeit' : ', fest eingestellt'}; Fokus-Modus ist ${isFokus ? 'an' : 'aus'}. ${help}`,
      }
    }

    if (word === 'panel' || word === 'leiste') {
      await $.ui.open({ id: PANE, title: PANE_TITLE })

      return { text: 'Seitenleiste von Moos & Holz geöffnet.' }
    }

    if (word.startsWith('timer')) {
      const arg = word.slice(5).trim()

      if (arg === 'aus' || arg === 'stop') {
        await stopTimer($)

        return { text: 'Fokus-Timer gestoppt.' }
      }

      const minutes = arg === '' ? 25 : Number.parseInt(arg, 10)

      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 240) {
        return { text: 'Gib die Fokuszeit in Minuten an, von 1 bis 240, zum Beispiel /holz timer 25.' }
      }

      await startTimer($, minutes)

      return { text: `Fokus-Timer läuft: ${minutes} Minuten. Die Statuszeile zählt mit, am Ende kommt eine Meldung.` }
    }

    if (word.startsWith('jahreszeit')) {
      const arg = word.slice(10).trim()
      const season = SAISONS[arg]

      if (season === undefined) {
        return { text: 'Möglich sind: frühling, sommer, herbst, winter oder auto.' }
      }

      await $.store.set(SAISON_KEY, arg)
      await refresh($)

      return { text: season === 'auto' ? `Die Jahreszeit folgt wieder dem Kalender: jetzt ${SEASON_NAMES[await read($, saison)]}.` : `Jahreszeit fest auf ${SEASON_NAMES[season]}.` }
    }

    if (word.startsWith('name')) {
      const called = e.args.trim().slice(4).trim().slice(0, 40)

      await $.store.set(NAME_KEY, called)
      await refresh($)

      return { text: called === '' ? 'Die Begrüßung nennt keinen Namen mehr.' : `Die Begrüßung nennt dich jetzt ${called}.` }
    }

    if (word.startsWith('detail')) {
      const arg = word.slice(6).trim()
      const isOn = arg === 'an' ? true : arg === 'aus' ? false : !(await read($, detail))

      await $.store.set(DETAIL_KEY, isOn)
      await refresh($)

      return {
        text: isOn
          ? 'Versuch: Der Hintergrund zeigt das Bild jetzt in voller Detailstufe, in vier Ebenen. Bleibt er leer oder zerstückelt, stellt /holz detail aus die einfache Fassung wieder her.'
          : 'Der Hintergrund zeigt das Bild jetzt in der einfachen Fassung, als eine Ebene mit Glühwürmchen und Schimmer.',
      }
    }

    if (word.startsWith('fokus')) {
      const rest = word.slice(5).trim()
      const isOn = rest === 'an' ? true : rest === 'aus' ? false : !(await read($, fokus))

      await $.store.set(FOKUS_KEY, isOn)
      await refresh($)

      return { text: isOn ? 'Fokus-Modus an: nichts bewegt sich mehr, und das Kaminknistern ist aus.' : 'Fokus-Modus aus: Licht und Glühwürmchen bewegen sich wieder.' }
    }

    const choice = ALIASES[word]

    if (choice === undefined) {
      return { text: `„${word}“ kenne ich nicht. ${help}` }
    }

    await $.store.set(CHOICE_KEY, choice)
    const p = await refresh($)

    return {
      text: choice === 'auto' ? `Moos & Holz folgt wieder der Uhrzeit: jetzt ${PHASE_NAMES[p]}.` : `Moos & Holz bleibt auf ${PHASE_NAMES[p]}, bis du /holz auto eingibst.`,
    }
  })

  // While Claude works on a turn, the light grows and the fireflies hurry.
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      errorTimer?.cancel()
      startedAt = await $.clock.now()
      await update($, sekunden, () => 0)
      await update($, wort, () => WORTE[turns++ % WORTE.length] ?? 'Clauding')
      await update($, status, () => 'arbeitet')

      turnTimer?.cancel()
      turnTimer = $.clock.every(1000, () => {
        void (async () => {
          const seconds = Math.round(((await $.clock.now()) - startedAt) / 1000)
          await update($, sekunden, () => seconds)
        })()
      })
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      turnTimer?.cancel()
      turnTimer = undefined

      const seconds = Math.round(((await $.clock.now()) - startedAt) / 1000)
      const ok = e.reason !== 'error'

      await update($, last, () => ({ seconds, ok }))
      await update($, status, () => (ok ? 'ruhig' : 'fehler'))

      if (!ok) {
        // The red glow fades again after a few seconds.
        errorTimer = $.clock.after(8000, () => {
          void update($, status, now => (now === 'fehler' ? 'ruhig' : now))
        })
      }
    }

    return next(e)
  })

  // A click on the bare backdrop sends a few fireflies up from that spot.
  on('ui.pointer', async ($, e, next) => {
    if ((await read($, fokus)) || (await read($, detail))) {
      return next(e)
    }

    const at = await $.clock.now()
    const id = nextBurst++

    await update($, bursts, list => [...list, { id, x: e.x, y: e.y, at }].slice(-4))
    $.clock.after(4000, () => {
      void update($, bursts, list => list.filter(one => one.id !== id))
    })

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }

    if (await read($, detail)) {
      // The picture in full detail is too large for one drawing, so it is four
      // still layers, one over the other, each filling the window. The frame is a
      // little taller than the picture and pinned to its top, with the dark of
      // its shadows below: a window taller than the picture shows that, not a gap.
      const { Box, Svg } = $.ui.resolve(e)
      const tall = Math.round(DETAIL_H * 1.25)
      const light = tints(await read($, phase), await read($, saison), DETAIL_W, tall)
      const fade = `<defs><linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${DETAIL_DARK}" stop-opacity="0"/><stop offset="1" stop-color="${DETAIL_DARK}"/></linearGradient></defs><rect y="${Math.round(DETAIL_H * 0.93)}" width="${DETAIL_W}" height="${Math.round(DETAIL_H * 0.07) + 2}" fill="url(#foot)"/>`
      // Each drawing says its own size, so a surface that sizes a drawing by its
      // markup gives every layer the same box. The first lies in the flow and
      // gives the frame its height; the others are placed over it.
      const frame = (inner: string): string =>
        `<svg xmlns="http://www.w3.org/2000/svg" width="${DETAIL_W}" height="${tall}" viewBox="0 0 ${DETAIL_W} ${tall}" preserveAspectRatio="xMidYMin slice">${inner}</svg>`
      const last = DETAIL.length - 1
      const layer = (inner: string, i: number) => (
        <Svg
          source={frame(`${i === 0 ? `<rect width="${DETAIL_W}" height="${tall}" fill="${DETAIL_DARK}"/>` : ''}${inner}${i === last ? fade + light : ''}`)}
          alt={i === 0 ? 'Ein Fluss im Wald bei Sonnenuntergang, als Illustration' : `Ein Fluss im Wald bei Sonnenuntergang, Ebene ${i + 1}`}
        />
      )

      return (
        <Box position="relative">
          {layer(DETAIL[0] ?? '', 0)}
          {DETAIL.slice(1).map((inner, i) => (
            <Box position="absolute" top={0} left={0} right={0}>
              {layer(inner, i + 1)}
            </Box>
          ))}
        </Box>
      )
    }

    const { Svg } = $.ui.resolve(e)
    const source = buildScene({
      phase: await read($, phase),
      // The backdrop stays calm whatever Claude does: the status row says it.
      status: 'ruhig',
      sonne: await read($, sonne),
      saison: await read($, saison),
      fokus: await read($, fokus),
      bursts: await read($, bursts),
      now: await $.clock.now(),
    })

    return <Svg source={source} alt="Ein Fluss im Wald bei Sonnenuntergang, als Illustration" isInteractive />
  })

  // The status row above the prompt: what Claude does, and for how long.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)
    const now = await read($, status)
    const isFokus = await read($, fokus)
    const place = isFokus ? ' · Fokus' : ''
    const left = await read($, rest)
    const timer = left > 0 ? ` · Fokuszeit: noch ${left} min` : ''

    if (now === 'arbeitet') {
      const seconds = await read($, sekunden)

      return (
        <Box>
          <Text color="#f8a66a" bold>
            ● {await read($, wort)}
          </Text>
          <Text dimColor>
            {' '}· {clock(seconds)}{timer}{place}
          </Text>
        </Box>
      )
    }

    const turn = await read($, last)

    if (now !== 'fehler' && turn === null) {
      // Before the first answer: a greeting for the time of day.
      const called = await read($, name)

      return (
        <Box>
          <Text color="#f8ba80">
            {greeting(localHour(await $.clock.now()))}{called === '' ? '' : `, ${called}`}
          </Text>
          <Text dimColor>
            {' '}· {PHASE_NAMES[await read($, phase)]} im {SEASON_NAMES[await read($, saison)]}{timer}{place}
          </Text>
        </Box>
      )
    }

    return (
      <Box>
        <Text color={now === 'fehler' ? '#e2685c' : '#6cc48e'}>{now === 'fehler' ? '▲ Mit Fehler beendet' : '○ Bereit'}</Text>
        <Text dimColor>
          {turn === null ? '' : ` · letzte Antwort ${clock(turn.seconds)}`}{timer}{place}
        </Text>
      </Box>
    )
  })

  // The app's own working line: forest words where it has none of its own.
  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    const hasWords = e.props.message !== null || (e.props.word !== '' && e.props.word !== 'Working')

    if (e.surface !== 'desktop' || hasWords) {
      return next(e)
    }

    const words = WALD[e.props.mode] ?? ['Clauding']

    return next({ ...e, props: { ...e.props, message: words[turns % words.length] ?? 'Clauding' } })
  })

  // Right-click rows, so no command has to be typed.
  on('ui.render', { component: 'ContextMenu' }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const isFokus = await read($, fokus)
    const isTiming = (await read($, timerEnde)) > 0
    const current = await read($, phase)
    const following = PHASES[(PHASES.indexOf(current) + 1) % PHASES.length] ?? 'abend'

    return (
      <Box flexDirection="column">
        <Button
          key="tageszeit"
          onPress={async () => {
            await $.store.set(CHOICE_KEY, following)
            await refresh($)
          }}
        >
          Tageszeit: {PHASE_NAMES[following]} <Text dimColor>Moos & Holz</Text>
        </Button>
        <Button
          key="fokus"
          onPress={async () => {
            await $.store.set(FOKUS_KEY, !isFokus)
            await refresh($)
          }}
        >
          {isFokus ? 'Fokus-Modus aus' : 'Fokus-Modus an'} <Text dimColor>Moos & Holz</Text>
        </Button>
        <Button key="timer" onPress={() => (isTiming ? stopTimer($) : startTimer($, 25))}>
          {isTiming ? 'Fokus-Timer stoppen' : 'Fokus-Timer: 25 Minuten'} <Text dimColor>Moos & Holz</Text>
        </Button>
      </Box>
    )
  })

  // The side panel: the look's switches.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const now = await read($, phase)
    const isFokus = await read($, fokus)
    const choice = await readChoice($)

    const pick = (word: Choice) => async () => {
      await $.store.set(CHOICE_KEY, word)
      await refresh($)
    }

    return (
      <Box flexDirection="column" gap={1}>
        <Text bold>Tageszeit: {PHASE_NAMES[now]}{choice === 'auto' ? ' (automatisch)' : ''}</Text>
        <Box gap={1} flexWrap="wrap">
          <Button key="auto" label="Auto" onPress={pick('auto')} />
          {PHASES.map(p => (
            <Button key={p} label={PHASE_NAMES[p]} onPress={pick(p)} />
          ))}
        </Box>
        <Button
          key="fokus"
          label={isFokus ? 'Fokus-Modus ausschalten' : 'Fokus-Modus einschalten'}
          onPress={async () => {
            await $.store.set(FOKUS_KEY, !isFokus)
            await refresh($)
          }}
        />
      </Box>
    )
  })
}
