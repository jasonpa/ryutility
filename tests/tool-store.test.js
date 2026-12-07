const assert = require('assert')
const fs = require('fs')
const path = require('path')
const {
  saveProfile,
  loadSavedProfile,
  toolStorageKey,
  hasAnyUrlParam,
  loadToolInputs,
  saveToolInputs,
  clearToolInputs,
  initToolSave,
} = require('../assets/js/site.js')

function createMockStorage(initial = {}) {
  const store = { ...initial }
  return {
    getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null },
    setItem(k, v) { store[k] = String(v) },
    removeItem(k) { delete store[k] },
    _store: store,
  }
}

function createMockButton(hidden = false) {
  const listeners = {}
  return {
    hidden,
    addEventListener(evt, fn) { listeners[evt] = fn },
    click() { if (listeners.click) listeners.click() },
  }
}

function withMockDom({ search = '', lang = 'en', elements = {} }, fn) {
  const prevWindow = global.window
  const prevDocument = global.document
  global.window = { location: { search } }
  global.document = {
    documentElement: { lang },
    getElementById(id) { return elements[id] || null },
  }
  try {
    return fn()
  } finally {
    if (prevWindow === undefined) delete global.window
    else global.window = prevWindow
    if (prevDocument === undefined) delete global.document
    else global.document = prevDocument
  }
}

let passed = 0, failed = 0

function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++ }
  catch (e) { console.error(`  ✗ ${name}: ${e.message}`); failed++ }
}

// toolStorageKey
test('toolStorageKey builds normalized per-tool keys and rejects invalid IDs', () => {
  assert.strictEqual(toolStorageKey('pace'), 'ryutility-tool-pace-v1')
  assert.strictEqual(toolStorageKey('hr-zones'), 'ryutility-tool-hr-zones-v1')
  assert.strictEqual(toolStorageKey(' Heat-Pace '), 'ryutility-tool-heat-pace-v1')
  assert.strictEqual(toolStorageKey(''), null)
  assert.strictEqual(toolStorageKey('   '), null)
  assert.strictEqual(toolStorageKey('///'), null)
  assert.strictEqual(toolStorageKey(null), null)
})

// hasAnyUrlParam
test('hasAnyUrlParam detects tool params while ignoring unrelated query params', () => {
  assert.strictEqual(hasAnyUrlParam('?dist=10k&mm=45', ['dist', 'hh', 'mm', 'ss']), true)
  assert.strictEqual(hasAnyUrlParam('?utm_source=twitter&embed=1', ['dist', 'hh', 'mm', 'ss']), false)
  assert.strictEqual(hasAnyUrlParam('', ['dist']), false)
  assert.strictEqual(hasAnyUrlParam('?dist=5k', []), false)
})

// saveToolInputs / loadToolInputs / clearToolInputs
test('saveToolInputs and loadToolInputs isolate each calculator and the brief baseline profile', () => {
  const storage = createMockStorage()
  saveProfile({ dist: '5k', mm: '24', ss: '30' }, storage)
  assert.strictEqual(saveToolInputs('pace', { solve: 'time', dist: '21.0975', dunit: 'km', pmm: '5', pss: '15' }, storage), true)
  assert.strictEqual(saveToolInputs('hr-zones', { hrMax: '', age: '38', hrRest: '' }, storage), true)
  assert.strictEqual(saveToolInputs('treadmill', { speed: '12.5', unit: 'kmh', incline: '2' }, storage), true)

  assert.deepStrictEqual(loadToolInputs('pace', storage), { solve: 'time', dist: '21.0975', dunit: 'km', pmm: '5', pss: '15' })
  assert.deepStrictEqual(loadToolInputs('hr-zones', storage), { hrMax: '', age: '38', hrRest: '' })
  assert.deepStrictEqual(loadToolInputs('treadmill', storage), { speed: '12.5', unit: 'kmh', incline: '2' })
  assert.strictEqual(loadToolInputs('splits', storage), null)
  assert.strictEqual(loadSavedProfile(storage).mm, '24')

  clearToolInputs('pace', storage)
  assert.strictEqual(loadToolInputs('pace', storage), null)
  assert.deepStrictEqual(loadToolInputs('hr-zones', storage), { hrMax: '', age: '38', hrRest: '' })
  assert.strictEqual(loadSavedProfile(storage).mm, '24')
})

test('saveToolInputs and loadToolInputs validate arguments and handle corrupt or throwing storage', () => {
  const storage = createMockStorage({
    'ryutility-tool-badjson-v1': '{broken',
    'ryutility-tool-array-v1': '[1,2,3]',
    'ryutility-tool-str-v1': '"text"',
  })
  assert.strictEqual(loadToolInputs('badjson', storage), null)
  assert.strictEqual(loadToolInputs('array', storage), null)
  assert.strictEqual(loadToolInputs('str', storage), null)
  assert.strictEqual(saveToolInputs('', { a: 1 }, storage), false)
  assert.strictEqual(saveToolInputs('pace', null, storage), false)
  assert.strictEqual(saveToolInputs('pace', [1, 2], storage), false)
  assert.strictEqual(saveToolInputs('pace', { a: 1 }, null), false)
  assert.strictEqual(loadToolInputs('pace', null), null)
  clearToolInputs('pace', null)

  const throwingStorage = {
    getItem() { throw new Error('SecurityError') },
    setItem() { throw new Error('QuotaExceededError') },
    removeItem() { throw new Error('SecurityError') },
  }
  assert.strictEqual(saveToolInputs('pace', { dist: '10' }, throwingStorage), false)
  assert.strictEqual(loadToolInputs('pace', throwingStorage), null)
  clearToolInputs('pace', throwingStorage)
})

// initToolSave DOM behavior
test('initToolSave restores saved inputs when no tool URL params are present', () => {
  const storage = createMockStorage()
  saveToolInputs('treadmill', { speed: '11.5', unit: 'kmh', incline: '1.5' }, storage)

  const saveBtn = createMockButton(false)
  const clearBtn = createMockButton(true)
  const statusEl = { textContent: '' }
  let applied = null
  let rendered = 0

  withMockDom({
    search: '?utm_source=test',
    lang: 'en',
    elements: { 'save-inputs': saveBtn, 'clear-inputs': clearBtn, 'copy-status': statusEl },
  }, () => {
    initToolSave({
      toolId: 'treadmill',
      urlKeys: ['speed', 'unit', 'incline'],
      storage,
      read: () => ({ speed: '13.0', unit: 'kmh', incline: '2.0' }),
      apply: s => { applied = s },
      onRender: () => { rendered++ },
    })
  })

  assert.deepStrictEqual(applied, { speed: '11.5', unit: 'kmh', incline: '1.5' })
  assert.strictEqual(rendered, 1)
  assert.strictEqual(clearBtn.hidden, false)
})

test('initToolSave preserves tool URL params without applying saved inputs, and wires save/clear', () => {
  const storage = createMockStorage()
  saveToolInputs('predict', { dist: '10k', hh: '0', mm: '44', ss: '10' }, storage)

  const saveBtn = createMockButton(false)
  const clearBtn = createMockButton(true)
  const statusEl = { textContent: '' }
  let applied = null
  let rendered = 0

  withMockDom({
    search: '?dist=5k&mm=20',
    lang: 'ko',
    elements: { 'save-inputs': saveBtn, 'clear-inputs': clearBtn, 'copy-status': statusEl },
  }, () => {
    initToolSave({
      toolId: 'predict',
      urlKeys: ['dist', 'hh', 'mm', 'ss'],
      storage,
      read: () => ({ dist: '5k', hh: '0', mm: '20', ss: '00' }),
      apply: s => { applied = s },
      onRender: () => { rendered++ },
    })

    assert.strictEqual(applied, null)
    assert.strictEqual(rendered, 0)
    assert.strictEqual(clearBtn.hidden, false)

    saveBtn.click()
    assert.deepStrictEqual(loadToolInputs('predict', storage), { dist: '5k', hh: '0', mm: '20', ss: '00' })
    assert.strictEqual(statusEl.textContent, '이 기기에 저장되었습니다!')

    clearBtn.click()
    assert.strictEqual(loadToolInputs('predict', storage), null)
    assert.strictEqual(clearBtn.hidden, true)
    assert.strictEqual(statusEl.textContent, '저장된 입력값을 초기화했습니다')
  })
})

test('initToolSave reports storage error cleanly on save failure', () => {
  const throwingStorage = {
    getItem() { return null },
    setItem() { throw new Error('QuotaExceededError') },
    removeItem() {},
  }
  const saveBtn = createMockButton(false)
  const clearBtn = createMockButton(true)
  const statusEl = { textContent: '' }

  withMockDom({
    lang: 'en',
    elements: { 'save-inputs': saveBtn, 'clear-inputs': clearBtn, 'copy-status': statusEl },
  }, () => {
    initToolSave({
      toolId: 'splits',
      urlKeys: ['dist'],
      storage: throwingStorage,
      read: () => ({ dist: '10k' }),
      apply: () => {},
    })
    saveBtn.click()
    assert.strictEqual(clearBtn.hidden, true)
    assert.ok(statusEl.textContent.includes('Could not save'))
  })
})

// Verify all 14 calculator HTML pages have valid markup, toolId wiring, and parseable inline JS
const CALCULATOR_PAGES = [
  { file: 'run/index.html', toolId: 'run', ko: false },
  { file: 'ko/run/index.html', toolId: 'run', ko: true },
  { file: 'pace/index.html', toolId: 'pace', ko: false },
  { file: 'ko/pace/index.html', toolId: 'pace', ko: true },
  { file: 'predict/index.html', toolId: 'predict', ko: false },
  { file: 'ko/predict/index.html', toolId: 'predict', ko: true },
  { file: 'hr-zones/index.html', toolId: 'hr-zones', ko: false },
  { file: 'ko/hr-zones/index.html', toolId: 'hr-zones', ko: true },
  { file: 'splits/index.html', toolId: 'splits', ko: false },
  { file: 'ko/splits/index.html', toolId: 'splits', ko: true },
  { file: 'treadmill/index.html', toolId: 'treadmill', ko: false },
  { file: 'ko/treadmill/index.html', toolId: 'treadmill', ko: true },
  { file: 'heat-pace/index.html', toolId: 'heat-pace', ko: false },
  { file: 'ko/heat-pace/index.html', toolId: 'heat-pace', ko: true },
]

CALCULATOR_PAGES.forEach(({ file, toolId, ko }) => {
  test(`${file} includes save/clear buttons, initToolSave("${toolId}"), and valid JS`, () => {
    const html = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
    assert.ok(html.includes('id="save-inputs"'), 'missing #save-inputs button')
    assert.ok(html.includes('id="clear-inputs"'), 'missing #clear-inputs button')
    assert.ok(html.includes('id="copy-status"'), 'missing #copy-status span')
    assert.ok(html.includes(ko ? '입력값 저장' : 'Save inputs'), 'missing localized Save label')
    assert.ok(html.includes(ko ? '저장 초기화' : 'Clear saved'), 'missing localized Clear label')
    assert.ok(html.includes(`toolId: '${toolId}'`), `missing toolId '${toolId}'`)

    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    assert.ok(scripts.length >= 1, 'expected inline <script>')
    scripts.forEach(match => {
      const js = match[1].replace(/\{\{[^}]+\}\}/g, '/stub/')
      new Function(js)
    })
  })
})

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exit(1)
