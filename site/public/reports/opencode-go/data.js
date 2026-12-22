export const tasks = ['ledger', 'shop', 'planner', 'monorepo']
const header = 'model,task,seconds,visible,visible_total,hidden,hidden_total,edited_tests,turns,tools,failed_calls,malformed,end,finish,solved,output,reasoning'

export function readTrials(csv) {
  const [first, ...lines] = csv.trim().split(/\r?\n/)
  if (first !== header || lines.length !== 85) throw new Error('Unexpected OpenCode Go trial file')
  const names = header.split(',')
  const seen = new Set()
  const trials = lines.map(line => {
    const cells = line.split(',')
    const row = Object.fromEntries(names.map((key, i) => [key, cells[i]]))
    const id = row.model + '/' + row.task
    if (cells.length !== names.length || !/^[a-z][a-z0-9.-]+$/.test(row.model) ||
        !tasks.includes(row.task) || seen.has(id)) throw new Error('Invalid trial ' + id)
    seen.add(id)
    for (const key of ['seconds', 'visible', 'visible_total', 'hidden', 'hidden_total', 'tools', 'turns', 'output']) {
      if (!/^\d+$/.test(row[key])) throw new Error('Invalid measurement for ' + id)
      row[key] = Number(row[key])
    }
    const passed = row.hidden === row.hidden_total && row.visible === row.visible_total &&
      row.end === 'done' && row.finish === 'stop'
    if (row.seconds === 0 || row.hidden > row.hidden_total || row.visible > row.visible_total ||
        row.edited_tests !== 'no' || row.solved !== (passed ? 'True' : 'False')) {
      throw new Error('Inconsistent result for ' + id)
    }
    return row
  })
  if (new Set(trials.map(t => t.model)).size !== 22 || !seen.has('qwen3.8-max/ledger') ||
      trials.filter(t => t.model === 'qwen3.8-max').length !== 1) throw new Error('Unexpected suite coverage')
  return trials
}

export function completeSuites(trials) {
  const suites = []
  for (const [model, rows] of Object.entries(Object.groupBy(trials, t => t.model))) {
    if (rows.length !== tasks.length) continue
    const sum = key => rows.reduce((total, row) => total + row[key], 0)
    const times = tasks.map(task => rows.find(row => row.task === task).seconds)
    suites.push({
      model, solved: rows.filter(t => t.solved === 'True').length, hidden: sum('hidden'),
      seconds: sum('seconds'), tools: sum('tools'), times,
    })
  }
  return suites.sort((a, b) => b.solved - a.solved || b.hidden - a.hidden || a.seconds - b.seconds)
}

export function selectTrials(trials, model, task, misses) {
  return trials.filter(t => (!model || t.model === model) && (!task || t.task === task) &&
    (!misses || t.solved === 'False'))
}
