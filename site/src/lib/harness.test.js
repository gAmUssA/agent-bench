import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { median, readTrials, summarize } from '../../public/reports/pi-vs-opencode/data.js'

const read = file => readFileSync('public/reports/pi-vs-opencode/' + file, 'utf8')
const csv = read('trials.csv')
const trials = readTrials(csv)

it.each([
  ['ink', 'pi', 84, 224, 13, 56],
  ['ink', 'opencode', 84, 342, 1, 96],
  ['qwen', 'pi', 80, 246, 3, 71],
  ['qwen', 'opencode', 83, 193, 11, 52],
])('keeps extra Shop trials out of the suite median for %s with %s', (model, harness, hidden, suite, wins, shop) => {
  const group = trials.filter(row => row.model === model)
  const { rows, sum, seconds, faster } = summarize(group, harness)
  expect(rows).toHaveLength(14)
  expect(sum('hidden_total')).toBe(84)
  expect([sum('hidden'), seconds, faster]).toEqual([hidden, suite, wins])
  expect(median(rows.filter(t => t.task === 'shop').map(t => t.seconds))).toBe(shop)
})

it('ties every trial outcome to the independent replay', () => {
  const replays = read('verified.csv').trim().split('\n').slice(1)
  expect(replays).toHaveLength(56)
  const missed = new Map(replays.map(line => line.split(',')))
  for (const t of trials) {
    const id = [t.model, t.rep, t.task, t.harness].join('-')
    expect(missed.has(id)).toBe(true)
    expect(missed.get(id) === '').toBe(t.passed === 'True')
  }
})

it('rejects incomplete, duplicate and invalid measurements', () => {
  const lines = csv.trim().split('\n')
  expect(() => readTrials(lines.slice(0, -1).join('\n'))).toThrow('Unexpected trial file')
  expect(() => readTrials(csv.replace(lines[1], lines[2]))).toThrow('Invalid trial')
  expect(() => readTrials(csv.replace('ledger,1,34,', 'ledger,1,?,'))).toThrow('Invalid measurement')
  expect(() => readTrials(csv.replace('ledger,1,', 'ledger,4,'))).toThrow('Invalid trial')
  expect(() => readTrials(csv.replace('shop,5,', 'shop,6,'))).toThrow('Invalid trial')
  expect(median([4, 1, 8, 6])).toBe(5)
})
