// ControlDash's version is written in several places because its hooks module
// cannot import plugin.json. Fail when any of them differs from plugin.json.
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const dir = 'plugins/control-dash'
const want = JSON.parse(read(`${dir}/.claude-plugin/plugin.json`)).version

const found = {
  '.claude-plugin/marketplace.json': JSON.parse(read('.claude-plugin/marketplace.json')).plugins.find(p => p.name === 'control-dash')?.version,
  [`${dir}/hooks/dash-art.ts`]: read(`${dir}/hooks/dash-art.ts`).match(/export const VERSION = '([^']+)'/)?.[1],
  [`${dir}/README.md`]: read(`${dir}/README.md`).match(/Current version: \*\*([^*]+)\*\*/)?.[1],
  'README.md': read('README.md').match(/\(plugins\/control-dash\/README\.md\) \| ([^ |]+) \|/)?.[1],
}

const wrong = Object.entries(found).filter(([, version]) => !want || version !== want)
for (const [file, version] of wrong) console.error(`${file}: ${version ?? 'no version found'}, plugin.json says ${want}`)
if (wrong.length) process.exit(1)
console.log(`ControlDash ${want}: all ${Object.keys(found).length} places match plugin.json`)
