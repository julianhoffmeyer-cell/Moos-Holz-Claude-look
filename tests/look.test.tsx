import { expect, mock, test } from 'claude-code/testing'

const BAND = { plugin: 'moos-und-holz', component: 'AbovePrompt', props: { hasSurvey: false } } as const

test('the look is set with style and sound, and focus mode drops the ambience', async ($, on) => {
  const sets: any[] = []
  mock.clock(on)
  mock.store(on)

  on('command.register', () => ({ value: { command: 'holz' } }))
  on('theme.set', (_, e: any) => (sets.push(e), { value: { isDrawn: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(sets.length).toBe(1)
  expect(sets[0].style.Text.fontSize).toBe(15)
  expect(sets[0].sound.ambience.layers.length).toBe(3)
  expect(sets[0].overrideColorScheme).toBe('dark')

  const night = await $.command.run({ command: 'holz', args: 'nacht' })
  expect(night.text).toMatch(/Kaminnacht/)
  expect(sets.at(-1).backdrop.scene).toBe('moos-nacht')

  const focus = await $.command.run({ command: 'holz', args: 'fokus an' })
  expect(focus.text).toMatch(/Fokus-Modus an/)
  expect(sets.at(-1).sound.ambience).toBe(undefined)
  expect(sets.at(-1).sound.cues.done.layers.length).toBe(1)

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Gute/ }))?.text).toMatch(/^Guten? (Morgen|Tag|Abend|Nacht)$/)
  expect((await ui.find({ type: 'Text', text: /Fokus/ }))?.text).toMatch(/Fokus/)
  await ui.unmount()
})

test('the status row follows a turn and an error, and hooks no tool call', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('command.register', () => ({ value: { command: 'holz' } }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e: any) => ({ text: e.answer }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'hallo', turnId: 't1' } as any)

  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /●/ }))?.text).toMatch(/● Clauding/)
  expect(await ui.find({ type: 'Svg' })).toBe(undefined)
  await ui.unmount()

  await $.turn.complete({ turnId: 't1', answer: 'x', durationMs: 5, isAborted: false, reason: 'error' } as any)
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Fehler/ }))?.text).toMatch(/Mit Fehler beendet/)
  await ui.unmount()
})

test('greeting, working word, focus timer and forest words', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const toasts: string[] = []
  on('command.register', () => ({ value: { command: 'holz' } }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('ui.toast', (_, e: any) => (toasts.push(e.text), { value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e: any) => ({ turnId: e.turnId }))
  on('ui.render', { component: 'Spinner' }, ($, e: any) => {
    const { Text } = $.ui.resolve(e)

    return <Text>{`spinner:${e.props.message ?? e.props.word}`}</Text>
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'holz', args: 'name Alex' })

  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Alex/ }))?.text).toMatch(/^Guten? (Morgen|Tag|Abend|Nacht), Alex$/)
  await ui.unmount()

  const started = await $.command.run({ command: 'holz', args: 'timer 2' })
  expect(started.text).toMatch(/2 Minuten/)
  await clock.advance(61_000)
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Fokuszeit/ }))?.text).toMatch(/noch 1 min/)
  await ui.unmount()
  await clock.advance(61_000)
  expect(toasts.join(' ')).toMatch(/Fokuszeit vorbei/)

  await $.turn.start({ text: 'hallo', turnId: 't1' } as any)
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Clauding/ }))?.text).toMatch(/● Clauding/)
  await ui.unmount()

  const spin = { plugin: 'moos-und-holz', component: 'Spinner', props: { word: 'Working', message: null, suffix: '…', mode: 'thinking' } } as const
  ui = await $.ui.mount({ ...spin, surface: 'desktop' } as any)
  expect((await ui.find({ type: 'Text', text: /spinner/ }))?.text).toMatch(/spinner:Denkt nach: /)
  await ui.unmount()
})

test('the backdrop is one drawing, and four layers when detail is turned on', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('command.register', () => ({ value: { command: 'holz' } }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const BACKDROP = { plugin: 'moos-und-holz', component: 'Backdrop', props: { scene: 'moos-abend', plugin: 'moos-und-holz', glass: false } } as const
  let ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' } as any)
  const one = await ui.findAll({ type: 'Svg' })
  expect(one.length).toBe(1)
  expect(String(one[0]?.props.source).length < 131072).toBe(true)
  await ui.unmount()

  await $.command.run({ command: 'holz', args: 'detail an' })
  ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' } as any)
  const layers = await ui.findAll({ type: 'Svg' })
  expect(layers.length).toBe(4)
  for (const layer of layers) {
    expect(String(layer.props.source).length < 131072).toBe(true)
  }
  await ui.unmount()
})
