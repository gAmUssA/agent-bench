import results from '../../public/reports/opencode-teams/trials.csv?raw'
import sessions from '../../public/reports/opencode-teams/sessions.csv?raw'

export const setups = {
  A: ['Inkling', 'Solo'],
  B: ['Inkling', '2 Inkling helpers'],
  C: ['Qwen4', 'Solo'],
  D: ['Qwen4', '2 Qwen4 helpers'],
  E: ['GPT-6 Luna', '2 Inkling helpers'],
} as const

export const tasks = {
  incident: 'Production Incident',
  booking: 'Double Booking',
  kafka: 'Kafka Consumer',
} as const

export type Setup = keyof typeof setups
export type Task = keyof typeof tasks
export const setupIds = Object.keys(setups) as Setup[]
export const taskIds = Object.keys(tasks) as Task[]

export const outcomes: Record<string, string> = {
  pass: 'Passed',
  tests: 'Failed tests',
  timeout: 'Timed out',
  'background-wait': 'Waiting at deadline',
  'no-edit': 'No edit',
  protected: 'Protected file changed',
  limit: 'Output limit',
  agent: 'Input cancelled',
  steps: 'Step limit',
  'grading-timeout': 'Grading timeout',
  done: 'Finished',
}

// Both measurement files contain only plain identifiers and decimal numbers.
function records(source: string) {
  const [header, ...rows] = source.trim().split(/\r?\n/)
  const fields = header.split(',')
  return rows.map((line) => {
    const cells = line.split(',')
    return Object.fromEntries(fields.map((key, i) => [key, cells[i]]))
  })
}

const slot = (r: Record<string, string>) => [r.arm, r.task, r.round].join('-')
const optional = (s: string) => (s === '' ? null : Number(s))

const actors = records(sessions).map((r) => ({
  slot: slot(r),
  role: r.role,
  model: r.model,
  state: r.state,
  start: Number(r.start),
  end: Number(r.end),
  first: optional(r.first),
  brief: Number(r.brief),
  tools: Number(r.tools),
  errors: Number(r.tool_errors),
  reasoning: Number(r.reasoning),
  cache: Number(r.cache),
  input: Number(r.input) + Number(r.cache_write) + Number(r.cache),
}))

export const trials = records(results).map((r) => ({
  slot: slot(r),
  setup: r.arm as Setup,
  task: r.task as Task,
  round: Number(r.round),
  seconds: Number(r.seconds),
  status: r.status,
  grade: r.grade,
  failures: r.failed_checks ? r.failed_checks.split('|') : [],
  edit: optional(r.edit),
  swap: Number(r.swapout_mib),
  actors: actors.filter((actor) => actor.slot === slot(r)),
}))
export type Trial = (typeof trials)[number]

const partner: Partial<Record<Setup, Setup>> = { A: 'B', B: 'A', C: 'D', D: 'C' }

export function counterpart(run: Trial) {
  return trials.find((r) => r.task === run.task && r.round === run.round && r.setup === partner[run.setup])
}

export const metrics = {
  seconds: 'Elapsed time',
  first: 'First tool',
  edit: 'First source edit',
  reasoning: 'Reasoning tokens',
  tools: 'Tool calls',
  cache: 'Cached input',
  swap: 'Swap-outs',
}

export type Metric = keyof typeof metrics

export function measure(run: Trial, metric: Metric) {
  const sum = (key: 'input' | 'cache' | 'tools' | 'reasoning') =>
    run.actors.reduce((n, actor) => n + actor[key], 0)
  switch (metric) {
    case 'first': {
      const times = run.actors.flatMap((a) => (a.first === null ? [] : [a.first]))
      return times.length ? Math.min(...times) : null
    }
    case 'cache':
      return sum('input') ? (100 * sum('cache')) / sum('input') : null
    case 'tools':
    case 'reasoning':
      return sum(metric)
    default:
      return run[metric]
  }
}

export function median(values: number[]) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2
}

export function summarize(setup: Setup, task: Task | 'all', metric: Metric) {
  const runs = trials.filter((r) => r.setup === setup && (task === 'all' || task === r.task))
  const values = runs.map((r) => measure(r, metric)).filter((n) => n !== null)
  return {
    setup,
    runs,
    passed: runs.filter((r) => r.status === 'pass').length,
    value: median(values),
    samples: values.length,
  }
}
