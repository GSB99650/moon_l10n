import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {check_json,check_many_json} from '../dist/bridge.mjs'

const en='examples/en.json', zh='examples/zh.json', fixed='examples/zh.fixed.json', ja='examples/ja.json'
const read=f=>readFileSync(f,'utf8')
const inputs=[ja,zh,fixed,zh]
const expected=inputs.map(f=>JSON.parse(check_json(read(en),read(f))))
const batch=JSON.parse(check_many_json(read(en),inputs.map(read)))
assert.deepEqual(batch,{errors:8,warnings:2,reports:expected})
assert.equal(JSON.parse(check_many_json(read(en),['{}','[1]'])).file,'target[1]')

for(const entry of ['cli.mjs','dist/cli.mjs']){
  function run(status,...args){
    const p=spawnSync(process.execPath,[entry,'--batch',...args,'--json'],{encoding:'utf8'})
    assert.equal(p.status,status,p.stderr+p.stdout)
    return JSON.parse(p.stdout)
  }
  assert.deepEqual(run(1,en,...inputs),batch)
  assert.equal(run(0,en,ja,fixed,'--strict').reports.length,2)
  assert.equal(run(0,'examples/en.old.json',zh).warnings,4)
  assert.equal(run(1,'examples/en.old.json',zh,'--strict').warnings,4)
  assert.equal(run(2,en,ja,'absent.json').file,'target[1]')
  assert.ok(run(2,en,ja,'--previous',en,zh).error)
  assert.ok(run(2,en).error)
  assert.ok(run(2,en,ja,'--batch').error)
}
console.log('Batch parity tests passed for the JS bridge and both CLI entry points')
