export const tasks = ['ledger', 'shop', 'planner', 'monorepo']

export function median(values) {
  const sorted = values.toSorted((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return (sorted[mid] + sorted[sorted.length - mid - 1]) / 2
}

export function readTrials(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/)
  const fields = header.split(',')
  const keys = new Set()
  if (lines.length !== 56 || text.includes('"')) throw new Error('Unexpected trial file')
  return lines.map(line => {
    const cells = line.split(',')
    const row = Object.fromEntries(fields.map((field, i) => [field, cells[i]]))
    const key = [row.model, row.harness, row.rep, row.task].join('-')
    if (cells.length !== fields.length || keys.has(key) ||
        !['ink', 'qwen'].includes(row.model) || !['pi', 'opencode'].includes(row.harness) ||
        !tasks.includes(row.task) || !['True', 'False'].includes(row.passed) ||
        !(row.task === 'shop' ? /^[1-5]$/ : /^[1-3]$/).test(row.rep)) {
      throw new Error('Invalid trial')
    }
    keys.add(key)
    for (const field of ['seconds', 'hidden', 'hidden_total', 'tools', 'turns', 'first_prompt', 'output', 'reasoning', 'aux_output']) {
      if (!/^\d+$/.test(row[field])) throw new Error('Invalid measurement')
      row[field] = Number(row[field])
    }
    return row
  })
}

export function summarize(group, harness) {
  const rows = group.filter(t => t.harness === harness)
  const sum = field => rows.reduce((total, row) => total + row[field], 0)
  const times = ['1', '2', '3'].map(rep =>
    rows.filter(t => t.rep === rep).reduce((total, t) => total + t.seconds, 0))
  const seconds = median(times)
  const faster = rows.filter(t => group.some(other =>
    other.task === t.task && other.rep === t.rep && other.seconds > t.seconds)).length
  return { rows, sum, times, seconds, faster }
}
