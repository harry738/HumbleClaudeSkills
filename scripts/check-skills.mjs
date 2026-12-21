// Structural check for every skill: node scripts/check-skills.mjs (exit 1 on a problem).
import fs from 'node:fs'
import path from 'node:path'

const problems = []
const walk = (node, at, bad) => {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${at}/${i}`, bad))
  if (Array.isArray(node.required) && node.properties)
    for (const k of node.required) if (!(k in node.properties)) bad(`${at}: required "${k}" is not in properties`)
  for (const [k, v] of Object.entries(node)) walk(v, `${at}/${k}`, bad)
}
const contract = fs.readFileSync('docs/multi-agent-contract.md', 'utf8').replace(/\r/g, '')
for (const name of fs.readdirSync('skills')) {
  const dir = path.join('skills', name)
  const bad = (m) => problems.push(`${name}: ${m}`)
  const md = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8').replace(/\r/g, '')
  if (md.match(/^name:\s*(.+)$/m)?.[1].trim() !== name) bad('frontmatter name differs from the directory')
  for (const [, link] of md.replace(/`[^`\n]*`/g, '').matchAll(/\]\(([^)#\s]+)[^)]*\)/g))
    if (!/^[a-z]+:/i.test(link)) {
      const target = path.join(dir, link)
      if (!fs.existsSync(target)) bad(`broken link ${link}`)
      else if (path.relative(dir, target).startsWith('..')) bad(`${link} is outside the skill, so it breaks once installed`)
    }
  for (const [, js] of md.matchAll(/```js\n([\s\S]*?)```/g)) {
    try {
      const AsyncFunction = (async () => {}).constructor
      new AsyncFunction('args', 'agent', 'pipeline', 'parallel', 'phase', 'log', 'budget', 'workflow', js.replace('export const meta', 'const meta'))
    } catch (e) { bad(`workflow sketch: ${e.message}`) }
    if (!/^return\b/m.test(js)) bad('workflow sketch returns nothing, so its result is lost')
    if (/readFile|require\(|Date\.now|Math\.random|new Date\(\)/.test(js)) bad('workflow sketch uses an API that Workflow scripts do not have')
  }
  if (/JSON\.parse\(args/.test(md)) bad('workflow sketch parses args; the lead passes the schema already parsed')
  const schemaFile = path.join(dir, 'schemas/output.schema.json')
  if (!fs.existsSync(schemaFile)) continue
  const schema = JSON.parse(fs.readFileSync(schemaFile, 'utf8'))
  if ('$schema' in schema) bad('output schema has a $schema line; the Workflow tool rejects 2020-12')
  if (schema.type !== 'object' || !schema.properties) bad('output schema root must be an object with properties')
  if (schema.properties?.skill?.const !== name) bad('output schema skill const differs from the directory')
  walk(schema, '', bad)
  const copy = path.join(dir, 'references/multi-agent-contract.md')
  if (!fs.existsSync(copy) || fs.readFileSync(copy, 'utf8').replace(/\r/g, '') !== contract) bad('contract copy is missing or stale: run sh scripts/sync-contract.sh')
}
console.log(problems.join('\n') || 'all skills ok')
process.exit(problems.length ? 1 : 0)
