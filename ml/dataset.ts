import { mkdirSync, writeFileSync } from 'node:fs'
import { plan, series } from './generator.ts'

const runs = plan()
mkdirSync('ml/data', { recursive: true })
writeFileSync('ml/data/partitions.json', JSON.stringify(runs, null, 2))
for (const split of ['train', 'validation', 'test']) {
  const group = runs.filter((run) => run.split === split)
  const lines = group.map((run) => JSON.stringify({ ...run, synthetic: true, series: series(run) }))
  writeFileSync('ml/data/' + split + '.jsonl', lines.join('\n') + '\n')
  console.log(split, group.length, 'corridas sintéticas')
}
