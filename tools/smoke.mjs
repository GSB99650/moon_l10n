import {spawnSync} from 'node:child_process'
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
function run(status,...args) {
  const p=spawnSync(process.execPath,['cli.mjs',...args,'--json'],{encoding:'utf8'})
  assert.equal(p.status,status,p.stderr + p.stdout)
  return JSON.parse(p.stdout)
}
const en='examples/en.json', zh='examples/zh.json', fixed='examples/zh.fixed.json'
const prev=['--previous','examples/en.old.json','examples/zh.old.json']
const bad=run(1,en,zh,...prev)
assert.deepEqual([bad.errors,bad.warnings],[4,2])
assert.deepEqual(bad.issues.map(i=>i.code).sort(),['empty','extra','missing','placeholder','stale','type'])
assert.equal(run(1,en,zh).warnings,1)
assert.equal(run(0,en,fixed,...prev,'--strict').issues.length,0)
assert.deepEqual(run(2,en,'missing-file.json'),{error:'ENOENT',file:'target'})
const scratch=mkdtempSync(join(tmpdir(),'moonl10n-'))
try {
  const file=join(scratch,'bad.json')
  writeFileSync(file,Buffer.from([0x7b,0xff,0x7d]))
  assert.deepEqual(run(2,file,fixed),{error:'Invalid UTF-8',file:'source'})
  assert.deepEqual(run(2,en,fixed,'--previous',en,file),{error:'Invalid UTF-8',file:'previousTarget'})
  writeFileSync(file,'{"x":1,"x":2}')
  assert.equal(run(2,en,fixed,'--previous',file,fixed).file,'previousSource')
} finally { rmSync(scratch,{recursive:true,force:true}) }
assert.ok(run(2,en,zh,'--previous').error)
assert.equal(run(0,'examples/en.old.json',zh).warnings,4)
assert.equal(run(1,'examples/en.old.json',zh,'--strict').errors,0)
console.log('CLI smoke tests passed')

