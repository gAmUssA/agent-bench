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
