import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { bySlug } from './content'

function trials(path) {
  const [header, ...lines] = readFileSync('public/reports/' + path, 'utf8').trim().split('\n')
  const keys = header.split(',')
  return lines.map(line => {
    const values = line.split(',')
    expect(values).toHaveLength(keys.length)
    return Object.fromEntries(keys.map((key, i) => [key, values[i]]))
  })
}

const sum = (rows, key) => rows.reduce((total, row) => total + Number(row[key]), 0)
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const rounds = rows => ['1', '2', '3'].map(rep => sum(rows.filter(row => row.rep === rep), 'seconds'))

it.each([
  ['inkling', 'dspark', 'Inkling · DSpark'],
  ['inkling', 'dflash', 'Inkling · DFlash2'],
  ['inkling', 'loopcd', 'Inkling · DSpark + LoopCD'],
  ['qwen4', 'on', 'Qwen4 · DFlash2 on'],
  ['qwen4', 'off', 'Qwen4 · DFlash2 off'],
])('checks %s %s totals and medians against the published trials', (model, mode, label) => {
  const report = bySlug.get('omlx-0-8-9').body
  const rows = trials('omlx-0-8-9/' + model + '.csv').filter(row => (row.mode ?? row.dflash) === mode)
  expect(rows).toHaveLength(14)
  expect(sum(rows, 'visible')).toBe(109)
  expect(sum(rows, 'hidden_total')).toBe(84)
  const solved = rows.filter(row => row.solved === 'True').length
  const times = rounds(rows)
  const time = median(times)
  const duration = Math.floor(time / 60) + 'm ' + String(time % 60).padStart(2, '0') + 's'
  expect(report).toContain(`| ${label} | ${solved}/14 | ${sum(rows, 'hidden')}/84 | ${times.join(', ')} | ${duration} |`)
  const tasks = ['ledger', 'shop', 'planner', 'monorepo'].map(task => {
    const group = rows.filter(row => row.task === task)
    expect(group.map(row => row.rep).sort().join('')).toBe(task === 'shop' ? '12345' : '123')
    return median(group.map(row => Number(row.seconds))) + 's'
  })
  expect(report).toContain(`| ${label} | ${tasks.join(' | ')} |`)
})

it('checks all nine hard trials and isolates the single Kafka miss', () => {
  const report = bySlug.get('agentic-hard').body
  const rows = trials('agentic-hard/trials.csv')
  expect(rows).toHaveLength(9)
  expect(sum(rows, 'visible')).toBe(39)
  expect(rows.filter(row => row.hidden !== row.total_hidden)).toMatchObject([{ task: 'kafka', rep: '3' }])
  const tasks = { incident: 'Production Incident', booking: 'Double Booking', kafka: 'Kafka Consumer', all: 'All three' }
  for (const [task, label] of Object.entries(tasks)) {
    const group = task === 'all' ? rows : rows.filter(row => row.task === task)
    const times = rounds(group)
    const solved = group.filter(row => row.visible === row.total_visible && row.hidden === row.total_hidden).length
    const score = sum(group, 'hidden') + '/' + sum(group, 'total_hidden')
    expect(report).toContain(`| ${label} | ${times.join('s | ')}s | ${median(times)}s | ${solved}/${group.length} | ${score} |`)
  }
})

it('keeps the OpenCode Kafka retests separate from the default rounds', () => {
  const report = bySlug.get('inkling-opencode').body
  const rows = trials('inkling-opencode/trials.csv')
  const baseline = rows.filter(row => row.effort === 'default')
  expect(rows).toHaveLength(29)
  expect(baseline).toHaveLength(23)
  expect(rows.every(row => row.edits === 'no' && row.harness === 'opencode')).toBe(true)
  for (const [effort, name] of [['default', 'Default'], ['medium', 'Medium'], ['low', 'Low']]) {
    const group = rows.filter(row => row.task === 'kafka' && row.effort === effort)
    expect(group.map(row => row.rep)).toEqual(['1', '2', '3'])
    const times = rounds(group)
    const solved = group.filter(row => row.status === 'done' && !row.missed).length
    expect(report).toContain(`| ${name} | ${times.join('s | ')}s | ${median(times)}s | ${solved}/3 | ${sum(group, 'hidden')}/27 | ${sum(group, 'truncations')} |`)
  }
  for (const row of rows) {
    expect(row.model).toBe('omlx/Inkling-2-Mini-oQ4e-mtp')
    if (row.error) {
      expect([row.error, row.status, row.task]).toEqual(['output-limit', 'exit 1', 'kafka'])
      expect(Number(row.truncations)).toBeGreaterThanOrEqual(3)
    } else {
      expect(row.status).toBe('done')
    }
  }
  for (const [label, tasks] of [
    ['Python', ['ledger', 'shop', 'planner', 'monorepo']],
    ['Hard', ['incident', 'booking', 'kafka']],
  ]) {
    const group = baseline.filter(row => tasks.includes(row.task))
    const solved = group.filter(row => row.status === 'done' && !row.missed).length
    const score = sum(group, 'hidden') + '/' + sum(group, 'total_hidden')
    const times = rounds(group.filter(row => Number(row.rep) <= 3))
    expect(report).toContain(`| ${label} | OpenCode | ${solved}/${group.length} | ${score} | ${times.join(', ')} | ${median(times)}s |`)
  }
})

it('publishes matched local OpenCode attempts with the corresponding scores', () => {
  const body = bySlug.get('opencode-matrix').body
  const rows = trials('opencode-matrix/trials.csv')
  const preview = body.includes('## First two tasks')
  const profiles = [
    ['qwen', 'Qwen4 · DFlash2'],
    ['nemo', 'Mistral NeMo 12B'],
    ['medium', 'Inkling · medium'],
    ['default', 'Inkling · default'],
  ]
  expect(rows).toHaveLength(preview ? 8 : 800)
  const tasks = [...new Set(rows.map(row => row.task))].sort()
  expect(tasks).toHaveLength(preview ? 2 : 40)
  if (preview) expect(tasks).toEqual(['grade-school', 'ledger'])
  for (const [id, label] of profiles) {
    const group = rows.filter(row => row.profile === id)
    const pilot = group.filter(row => row.rep === '1' && ['grade-school', 'ledger'].includes(row.task))
    expect(pilot).toHaveLength(2)
    const passed = pilot.filter(row => row.status === 'pass').length
    const failed = pilot.filter(row => row.status === 'tests').length
    const timedOut = pilot.filter(row => row.status === 'timeout').length
    const unchanged = id === 'nemo' ? 2 : 0
    expect(body).toContain(`| ${label} | ${passed} | ${failed - unchanged} | ${unchanged} | ${timedOut} |`)
    for (const task of tasks) {
      const attempts = group.filter(row => row.task === task)
      expect(attempts.map(row => row.rep).sort().join('')).toBe(preview ? '1' : '12345')
    }
    if (preview) {
      const status = { pass: 'Passed', tests: 'Failed tests', protected: 'Protected files changed', timeout: 'Timed out', limit: 'Output limit', agent: 'Agent error', 'grading-timeout': 'Grading timeout' }
      const outcomes = group.map(row => status[row.status] + ' · ' + Number(row.seconds).toFixed(2) + 's')
      expect(body).toContain(`| ${label} | ${outcomes.join(' | ')} | ${sum(group, 'reasoning')} | ${sum(group, 'tool_errors')} | ${sum(group, 'truncations')} |`)
    } else {
      const count = group.filter(row => row.status === 'pass').length
      expect(body).toContain(`| ${label} | ${count}/200 | ${(count / 2).toFixed(1)}% |`)
    }
  }
})
