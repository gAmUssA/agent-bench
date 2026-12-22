import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { completeSuites, readTrials, selectTrials } from '../../public/reports/opencode-go/data.js'

const read = name => readFileSync('public/reports/opencode-go/' + name, 'utf8')
const csv = read('trials.csv')
const trials = readTrials(csv)

it('compares only complete suites and retains the separate Ledger attempt', () => {
  const suites = completeSuites(trials)
  expect(suites).toHaveLength(21)
  expect(suites.filter(s => s.hidden === 24)).toHaveLength(20)
  expect(suites[0]).toEqual({ model: 'gpt-6-luna', solved: 4, hidden: 24, seconds: 69, tools: 38, times: [15, 21, 22, 11] })
  expect(suites[1]).toMatchObject({ model: 'deepseek-v4.1-flash', seconds: 75 })
  expect(suites.at(-1)).toMatchObject({ model: 'glm-5.3-flash', solved: 3, hidden: 22, seconds: 198 })
  expect(suites.some(s => s.model === 'qwen3.8-max')).toBe(false)
  expect(selectTrials(trials, 'qwen3.8-max', 'ledger', false)).toMatchObject([{ seconds: 48, hidden: 5 }])
  expect(selectTrials(trials, '', 'shop', true)).toMatchObject([{ model: 'glm-5.3-flash', hidden: 4 }])
  expect(selectTrials(trials, '', 'ledger', true)).toHaveLength(0)
})

it('matches every score to its replay and the original task sizes', () => {
  const replay = new Map(read('verified.csv').trim().split('\n').slice(1).map(line => line.split(',')))
  expect(replay.size).toBe(85)
  const checks = { ledger: [8, 5], shop: [8, 6], planner: [8, 7], monorepo: [7, 6] }
  for (const t of trials) {
    expect([t.visible_total, t.hidden_total]).toEqual(checks[t.task])
    expect(t.visible).toBe(t.visible_total)
    const missed = replay.get(t.model + '/' + t.task)
    expect(missed).toBe(t.solved === 'True' ? '' : 'test_bundle_three_items_and_case test_rules_with_lowercase_skus')
  }
})

it('rejects missing, duplicate, damaged and inconsistent trial records', () => {
  const lines = csv.trim().split('\n')
  expect(() => readTrials(lines.slice(1).join('\n'))).toThrow('Unexpected OpenCode')
  expect(() => readTrials(csv.replace(lines[1], lines[2]))).toThrow('Invalid trial')
  expect(() => readTrials(csv.replace('ledger,28,', 'ledger,?,'))).toThrow('Invalid measurement')
  expect(() => readTrials(csv.replace(',False,', ',True,'))).toThrow('Inconsistent result')
  expect(() => readTrials(csv.replace('qwen3.8-max,ledger', 'qwen3.8-max,shop'))).toThrow('Unexpected suite')
})
