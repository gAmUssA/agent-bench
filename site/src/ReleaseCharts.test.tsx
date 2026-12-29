import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { paired, scores } from './ReleaseCharts'
import { ResultPage } from './ResultPage'
import { bySlug } from './lib/content'
import { BASE } from './lib/routes'

const slug = 'omlx-0-8-10-dev1'
const labels: Record<string, string> = {
  ink: 'Inkling 2 Mini',
  qwen: 'Qwen4',
  muse: 'Muse Glimmer 1.5',
  q36: 'Qwen3.6',
  gemma: 'Gemma 4',
  nano: 'NemoChonk Nano',
}
const tasks = ['ledger', 'shop', 'planner', 'monorepo', 'incident', 'booking', 'kafka']

function csv(name: string) {
  const raw = readFileSync('public/reports/' + slug + '/' + name + '.csv', 'utf8')
  expect(raw).not.toMatch(/["\r]/)
  const [header, ...lines] = raw.trim().split('\n')
  const keys = header.split(',')
  return lines.map((line) => {
    const fields = line.split(',')
    expect(fields).toHaveLength(keys.length)
    return Object.fromEntries(keys.map((key, i) => [key, fields[i]]))
  })
}

it('compares matched warm runs and counts the four simultaneous requests once per batch', () => {
  const rows = csv('speed')
  expect(rows).toHaveLength(84)
  for (const r of rows) {
    expect(Number(r.requests)).toBe(r.workload === 'four' ? 4 : 1)
    expect(Number(r.prompt_tokens)).toBeGreaterThan(0)
    expect(Number(r.tokens_per_second)).toBeCloseTo(Number(r.output_tokens) / Number(r.seconds), 1)
  }
  const long: Record<string, string> = { qwen: '32k', muse: '16k', q36: '4k', gemma: '24k', nano: '16k' }
  for (const model of Object.keys(labels)) {
    const workloads = ['single']
    if (['ink', 'qwen', 'muse'].includes(model)) workloads.push('four')
    if (long[model]) workloads.push(long[model])
    for (const workload of workloads) {
      const matched = rows.filter((r) => r.model === model && r.workload === workload)
      const values = ['stable', 'dev'].map((version) => {
        const group = matched.filter((r) => r.version === version)
        expect(group.map((r) => r.rep)).toEqual(['1', '2', '3'])
        return group.map((r) => Number(r.tokens_per_second)).sort((a, b) => a - b)[1]
      })
      if (workload !== 'single' && workload !== 'four') continue
      const pair = paired(workload).find((r) => r.model === model)!
      expect([pair.before, pair.after]).toEqual(values)
      expect(pair.change).toBeCloseTo(((values[1] - values[0]) * 100) / values[0])
      const label = workload === 'four' ? 'four requests' : 'one request'
      const sign = pair.change > 0 ? '+' : '−'
      expect(bySlug.get(slug)!.body).toContain(
        `| ${labels[model]} · ${label} | ${pair.before.toFixed(2)} | ${pair.after.toFixed(2)} | ${sign}${Math.abs(pair.change).toFixed(1)}% |`,
      )
    }
  }
  expect(paired('four')).toHaveLength(3)
  expect(paired('single')).toHaveLength(6)
})

it('keeps failures in wall time and isolates the stable controls', () => {
  const trials = csv('trials')
  expect(trials).toHaveLength(56)
  const report = bySlug.get(slug)!
  for (const [model, name] of Object.entries(labels)) {
    for (const version of ['dev', 'stable']) {
      const rows = trials.filter((r) => r.model === model && r.version === version)
      if (version === 'stable' && !['qwen', 'ink'].includes(model)) {
        expect(rows).toHaveLength(0)
        continue
      }
      expect(rows.map((r) => r.task)).toEqual(tasks)
      const passed = rows.filter((r) => r.status === 'pass').length
      const seconds = rows.reduce((sum, r) => sum + Number(r.seconds), 0)
      const late = rows.filter((r) => r.timeout_grade === 'pass').length
      for (const row of rows) {
        if (['timeout', 'background-wait'].includes(row.status)) {
          expect(['pass', 'tests']).toContain(row.timeout_grade)
        } else {
          expect(row.timeout_grade).toBe('')
        }
      }
      const label = version === 'dev' ? '0.8.10.dev1' : '0.8.9'
      expect(report.body).toContain(`| ${name} | ${label} | ${passed}/7 | ${seconds.toFixed(1)} s | ${late} |`)
      if (version === 'stable') continue
      expect(scores('all').find((r) => r.model === model)).toMatchObject({ passed, seconds, late })
      for (const row of rows) {
        expect(Number(row.seconds)).toBeGreaterThan(0)
        expect(scores(row.task).find((r) => r.model === model)?.matching).toEqual([row])
      }
    }
  }
})

it('pairs the two hard-task retests with the original attempts', () => {
  const extra = csv('retests')
  expect(extra).toHaveLength(12)
  for (const [task, name] of Object.entries({
    incident: 'Production Incident',
    booking: 'Double Booking',
    kafka: 'Kafka Consumer',
  })) {
    const cells = ['ink', 'muse'].map((model) => {
      const more = extra.filter((r) => r.model === model && r.task === task && r.version === 'dev')
      expect(more.map((r) => r.round)).toEqual(['2', '3'])
      const original = scores(task).find((r) => r.model === model)!.matching
      const group = [...original, ...more]
      expect(group.map((r) => r.status)).toEqual(['pass', 'pass', 'pass'])
      const times = group.map((r) => Math.round(Number(r.seconds)))
      return times.join(', ') + ' | ' + times.toSorted((a, b) => a - b)[1] + ' s'
    })
    expect(bySlug.get(slug)!.body).toContain(`| ${name} | ${cells.join(' | ')} |`)
  }
})

it('renders the comparison and all three downloads inside the published route', () => {
  const markup = renderToStaticMarkup(<ResultPage page={bySlug.get(slug)!} />)
  expect(markup).toContain('Which models solved the tasks?')
  expect(markup).toContain('How fast was generation?')
  expect(markup).not.toMatch(/NaN|undefined|Infinity/)
  for (const name of ['speed', 'trials', 'retests'])
    expect(markup).toContain(BASE + 'reports/' + slug + '/' + name + '.csv')
})
