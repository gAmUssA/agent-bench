import { expect, it } from 'vitest'
import { measure, median, metrics, setupIds, summarize, taskIds, trials, type Metric } from './teams'

it('takes the middle pair for even samples and distinguishes missing data from zero', () => {
  expect(median([19, 2, 1, 9])).toBe(5.5)
  expect(median([19, 1, 2])).toBe(2)
  expect(median([0])).toBe(0)
  expect(median([])).toBeNull()
})

it('uses the first tool across all sessions and weights cache reuse by input volume', () => {
  const run = trials[0]
  const actor = run.actors[0]
  const sample = {
    ...run,
    seconds: 40,
    edit: null,
    swap: 0,
    actors: [
      { ...actor, input: 200, cache: 180, first: 5, reasoning: 21, tools: 3 },
      { ...actor, input: 100, cache: 0, first: 2, reasoning: 35, tools: 1 },
      { ...actor, input: 0, cache: 0, first: null, reasoning: 1, tools: 0 },
    ],
  }
  expect(measure(sample, 'cache')).toBe(60)
  expect(measure(sample, 'first')).toBe(2)
  expect(measure(sample, 'reasoning')).toBe(57)
  expect(measure(sample, 'tools')).toBe(4)
  expect(measure(sample, 'edit')).toBeNull()
  expect(measure(sample, 'swap')).toBe(0)
  expect(measure(sample, 'seconds')).toBe(40)
  expect(measure({ ...sample, actors: sample.actors.slice(2) }, 'first')).toBeNull()
  expect(measure({ ...sample, actors: sample.actors.slice(2) }, 'cache')).toBeNull()
})

it('keeps failures in the denominator and discloses missing timings for each metric', () => {
  for (const setup of setupIds) {
    for (const task of ['all' as const, ...taskIds]) {
      const expected = trials.filter((r) => r.setup === setup && (task === 'all' || r.task === task))
      for (const metric of Object.keys(metrics) as Metric[]) {
        const group = summarize(setup, task, metric)
        const observed = expected.map((run) => measure(run, metric)).filter((n) => n !== null)
        expect(group.samples).toBe(observed.length)
        expect(group.value).toBe(median(observed))
        expect(group.runs).toEqual(expected)
        expect(group.passed).toBe(expected.filter((r) => r.status === 'pass').length)
      }
    }
  }
})
