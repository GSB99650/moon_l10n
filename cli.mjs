#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { check_json, compare_json, review_json, check_many_json } from './_build/js/release/build/bridge/bridge.js'

const usage = [
  'node cli.mjs SOURCE TARGET [--previous OLD_SOURCE OLD_TARGET [--reviews FILE]] [--json] [--strict]',
  'node cli.mjs --batch SOURCE TARGET [TARGET ...] [--json] [--strict]'
].join('\n')
const argv = process.argv.slice(2)
const json = argv.includes('--json')
const batch = argv.includes('--batch')

function load(file, role) {
  try {
    const bytes = readFileSync(file)
    return new TextDecoder('utf-8', {fatal:true}).decode(bytes)
  } catch (e) {
    const reason = e.code === 'ERR_ENCODING_INVALID_ENCODED_DATA'
      ? 'Invalid UTF-8' : (e.code || 'Cannot read file')
    throw Object.assign(new Error(reason), {file:role})
  }
}

function display(report) {
  for (const i of report.issues) {
    const labels = i.code === 'stale' ? ['new','old']
      : i.code === 'placeholder' ? ['missing','unexpected'] : ['expected','actual']
    console.log(i.code.padEnd(12), JSON.stringify(i.path),
      labels[0]+'='+JSON.stringify(i.expected), labels[1]+'='+JSON.stringify(i.actual))
  }
  console.log(report.errors+' error(s), '+report.warnings+' warning(s)')
}

function run() {
  if (argv.includes('--help')) { console.log(usage); return 0 }
  const flags = ['--json','--strict','--batch']
  if (flags.some(f => argv.indexOf(f) !== argv.lastIndexOf(f))) throw Error(usage)
  const args = argv.filter(x => !flags.includes(x))
  const review = args.indexOf('--reviews')
  let recordsFile
  if (review !== -1) {
    if (batch || args.length !== 7 || review !== 5 || args[6].startsWith('--')) throw Error(usage)
    recordsFile = args[6]
    args.splice(5,2)
  }
  const previous = !batch && args.length === 5 && args[2] === '--previous'
  if (args.length < 2 || (!batch && args.length !== 2 && !previous)) throw Error(usage)
  const files = args.filter((_, i) => !previous || i !== 2)
  if (files.some(x => x.startsWith('--'))) throw Error(usage)

  const roles = ['source', 'target', 'previousSource', 'previousTarget']
  const texts = files.map((file,i) => load(file, batch && i ? 'target['+(i-1)+']' : roles[i]))
  const r = JSON.parse(batch ? check_many_json(texts[0],texts.slice(1))
    : recordsFile !== undefined ? review_json(...texts,load(recordsFile,'reviews'))
    : previous ? compare_json(...texts) : check_json(...texts))
  if (batch && !r.error && r.reports.length !== files.length-1) {
    throw Error('Incomplete batch result')
  }
  if (json) console.log(JSON.stringify(r,null,2))
  else if (r.error) console.error(r.file, r.error)
  else if (batch) {
    for (const [index,report] of r.reports.entries()) {
      console.log('target['+index+']', JSON.stringify(files[index+1]))
      display(report)
    }
    console.log('Total:',r.errors+' error(s), '+r.warnings+' warning(s)')
  } else {
    display(r)
    if (r.applied) {
      for (const d of r.applied) console.log('reviewed',JSON.stringify(d.path),JSON.stringify(d.reason))
      for (const d of r.unused) console.log('unused review',JSON.stringify(d.path))
      console.log(r.applied.length+' applied, '+r.unused.length+' unused')
    }
  }
  if (r.error) return 2
  return r.errors || (argv.includes('--strict') && r.warnings) ? 1 : 0
}

try { process.exitCode = run() } catch (e) {
  if (json) console.log(JSON.stringify({error:e.message,file:e.file}))
  else console.error(e.file ? e.file+' '+e.message : e.message)
  process.exitCode = 2
}
