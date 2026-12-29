// Run after building. No Git checkout, registry access or npm install required.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'

const read=path=>readFileSync(path,'utf8')
const {version}=JSON.parse(read('package.json'))
assert.match(version,/^\d+\.\d+\.\d+$/)
assert.equal(read('moon.mod').match(/^version\s*=\s*"([^"]+)"/m)?.[1],version)
const html=read('dist/MoonL10n.html')
assert.ok(html.includes('MoonL10n v'+version+'<'),'Wrong offline version')
assert.ok(!html.includes('/*APP*/') && !html.includes('<!--LICENSE-->'))
for (const path of ['LICENSE','LICENSE-core.txt','THIRD_PARTY.md']) {
  const notice=read(path).trim().replaceAll('--','- -')
  assert.ok(notice && html.includes(notice),'Missing notice '+path)
}
for (const file of ['README.md',...readdirSync('docs').filter(f=>f.endsWith('.md')).map(f=>'docs/'+f)]) {
  for (const [,href] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
    if (/^(https?:|#)/.test(href)) continue
    assert.ok(existsSync(resolve(dirname(file),href.split('#')[0])),file+' missing '+href)
  }
}
// The README demo must actually run and list all three outcomes.
const demo=spawnSync('moon',['run','cmd/demo'],{encoding:'utf8'})
assert.equal(demo.status,0,demo.error?.message || demo.stderr)
const results=[...demo.stdout.matchAll(/(\d+) 个错误，(\d+) 个提醒/g)].map(m=>m.slice(1))
assert.deepEqual(results,[['4','1'],['4','2'],['0','0']])
assert.ok(demo.stdout.includes('/account/trial'))
console.log('Demo results, documentation links, offline version and license text verified for '+version)
