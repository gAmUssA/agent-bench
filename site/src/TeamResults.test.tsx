import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Home } from './Home'
import { ResultPage } from './ResultPage'
import { bySlug } from './lib/content'
import { BASE } from './lib/routes'
import { counterpart, outcomes, setupIds, summarize, taskIds, trials } from './lib/teams'

it('includes each task and round once per setup, with complete session evidence', () => {
  const rows = readFileSync('public/reports/opencode-teams/sessions.csv', 'utf8').trim().split('\n')
  expect(rows).toHaveLength(100)
  expect(trials).toHaveLength(45)
  expect(trials.flatMap((r) => r.actors)).toHaveLength(99)
  for (const setup of setupIds) {
    for (const task of taskIds) {
      expect(summarize(setup, task, 'seconds').runs.map((r) => r.round)).toEqual([1, 2, 3])
    }
  }
  for (const run of trials) {
    const team = ['B', 'D', 'E'].includes(run.setup)
    expect(run.actors.map((a) => a.role)).toEqual(team ? ['explorer', 'reviewer', 'lead'] : ['lead'])
    expect(outcomes[run.status]).toBeDefined()
    expect(outcomes[run.grade]).toBeDefined()
    expect(run.seconds).toBeGreaterThan(0)
    expect(run.seconds).toBeLessThan(301)
    expect(run.swap).toBeGreaterThanOrEqual(0)
    if (run.status === 'pass') {
      expect(run.grade).toBe('pass')
      expect(run.edit).not.toBeNull()
      expect(run.failures).toEqual([])
    }
    if (run.grade === 'tests') expect(run.failures.length).toBeGreaterThan(0)
    const lead = run.actors.at(-1)!
    expect(lead.end).toBe(run.seconds)
    if (run.edit !== null) {
      expect(run.edit).toBeGreaterThanOrEqual(lead.start)
      expect(run.edit).toBeLessThanOrEqual(run.seconds)
    }
    for (const actor of run.actors) {
      const local = ['C', 'D'].includes(run.setup) ? 'omlx/Qwen4-35B-A3B-oQ4e-mtp' : 'omlx/Inkling-2-Mini-oQ4e-mtp'
      expect(actor.model).toBe(run.setup === 'E' && actor.role === 'lead' ? 'opencode-go/gpt-6-luna' : local)
      expect(actor.end).toBeGreaterThan(actor.start)
      expect(actor.cache).toBeLessThanOrEqual(actor.input)
      expect(actor.errors).toBeLessThanOrEqual(actor.tools)
      if (actor.first !== null) {
        expect(actor.first).toBeGreaterThanOrEqual(actor.start)
        expect(actor.first).toBeLessThanOrEqual(actor.end)
      }
    }
    if (team) {
      const [a, b] = run.actors
      expect(Math.max(a.start, b.start)).toBeLessThan(Math.min(a.end, b.end))
      expect(lead.start).toBeGreaterThanOrEqual(Math.max(a.end, b.end))
      expect(lead.start).toBeLessThan(76)
    }
    const other = counterpart(run)
    if (run.setup === 'E') expect(other).toBeUndefined()
    else {
      expect(other?.task).toBe(run.task)
      expect(other?.round).toBe(run.round)
      expect(other?.setup).toBe(({ A: 'B', B: 'A', C: 'D', D: 'C' })[run.setup])
    }
  }
})

it('ties the headline to the seven shared Inkling passes', () => {
  const solo = summarize('A', 'all', 'seconds')
  expect(solo.passed).toBe(8)
  expect(summarize('B', 'all', 'seconds').passed).toBe(7)
  expect(summarize('E', 'all', 'seconds').passed).toBe(9)
  const common = solo.runs.filter((r) => r.status === 'pass' && counterpart(r)?.status === 'pass')
  expect(common).toHaveLength(7)
  expect(common.reduce((sum, r) => sum + r.seconds - counterpart(r)!.seconds, 0)).toBeCloseTo(3.727, 3)
})

it('links to the timeline from home and offers both data files and every attempt', () => {
  const page = bySlug.get('opencode-teams')!
  expect(renderToStaticMarkup(<Home />)).toContain(BASE + 'bench-results/opencode-teams')
  const html = renderToStaticMarkup(<ResultPage page={page} />)
  expect(html.match(/aria-pressed="/g)).toHaveLength(45)
  expect(html).toContain('2 of 2 helpers sent notes')
  expect(html).toContain('a total of four seconds')
  expect(html).not.toMatch(/NaN|undefined|Infinity/)
  for (const name of ['sessions', 'trials', 'retest-sessions', 'retest-trials']) {
    expect(html).toContain(BASE + 'reports/opencode-teams/' + name + '.csv')
  }
})

it('keeps all four Kafka retests outside the main comparison', () => {
  const rows = readFileSync('public/reports/opencode-teams/retest-trials.csv', 'utf8').trim().split('\n').slice(1)
  expect(rows.map((r) => r.split(',').slice(0, 5))).toEqual([
    ['A', 'kafka', '4', 'timeout', 'no-edit'],
    ['B', 'kafka', '4', 'pass', 'pass'],
    ['C', 'kafka', '4', 'pass', 'pass'],
    ['D', 'kafka', '4', 'timeout', 'no-edit'],
  ])
  const sessions = readFileSync('public/reports/opencode-teams/retest-sessions.csv', 'utf8').trim().split('\n').slice(1)
  expect(sessions).toHaveLength(8)
  expect(sessions.every((s) => s.split(',').slice(1, 3).join() === 'kafka,4')).toBe(true)
  expect(trials.every((r) => r.round < 4)).toBe(true)
})
