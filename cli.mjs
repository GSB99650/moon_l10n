#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { check_json, compare_json } from './_build/js/release/build/bridge/bridge.js'

const usage = 'node cli.mjs SOURCE TARGET [--previous OLD_SOURCE OLD_TARGET] [--json] [--strict]'
const argv = process.argv.slice(2)
const json = argv.includes('--json')
function run() {
  if (argv.includes('--help')) { console.log(usage); return 0 }
  const args = argv.filter(x => x !== '--json' && x !== '--strict')
  if (!(args.length === 2 || (args.length === 5 && args[2] === '--previous'))) throw Error(usage)
  const files = args.filter((_, i) => i !== 2)
  if (files.some(x => x.startsWith('--'))) throw Error(usage)
  // Keep the same file labels as the MoonBit parser even if decoding fails.
  const roles = ['source', 'target', 'previousSource', 'previousTarget']
  const texts = files.map((file, i) => {
    try {
      const bytes = readFileSync(file)
      return new TextDecoder('utf-8', {fatal:true}).decode(bytes)
    } catch (e) {
      const reason = e.code === 'ERR_ENCODING_INVALID_ENCODED_DATA'
        ? 'Invalid UTF-8' : (e.code || 'Cannot read file')
      throw Object.assign(new Error(reason), {file:roles[i]})
    }
  })
  const r = JSON.parse(texts.length === 2 ? check_json(...texts) : compare_json(...texts))
  if (json) console.log(JSON.stringify(r, null, 2))
  else if (r.error) console.error(r.file, r.error)
  else {
    for (const i of r.issues) {
      const labels = i.code === 'stale' ? ['new','old'] : i.code === 'placeholder' ? ['missing','unexpected'] : ['expected','actual']
      console.log(i.code.padEnd(12), JSON.stringify(i.path), labels[0]+'='+JSON.stringify(i.expected), labels[1]+'='+JSON.stringify(i.actual))
    }
    console.log(r.errors+' error(s), '+r.warnings+' warning(s)')
  }
  if (r.error) return 2
  return r.errors || (argv.includes('--strict') && r.warnings) ? 1 : 0
}
try { process.exitCode = run() } catch (e) {
  if (json) console.log(JSON.stringify({error:e.message,file:e.file}))
  else console.error(e.file ? e.file+' '+e.message : e.message)
  process.exitCode = 2
}
