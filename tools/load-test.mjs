// Deterministic validation with one deliberate defect per 100 entries.
import assert from 'node:assert/strict'
import { compare_json } from '../_build/js/release/build/bridge/bridge.js'
const en={},zh={},oldEn={},oldZh={}
for(let i=0;i<10000;i++){
  const k='task/'+i
  oldEn[k]='Item '+i+' for {name}'
  oldZh[k]='{name} 的任务 '+i
  en[k]=oldEn[k]
  zh[k]=oldZh[k]
  if(i%200===0) en[k]='Updated item '+i+' for {name}'
  if(i%200===100) zh[k]='{user} 的任务 '+i
}
const inputs=[en,zh,oldEn,oldZh].map(x=>JSON.stringify(x))
const start=performance.now()
const r=JSON.parse(compare_json(...inputs))
const elapsed=performance.now()-start
assert.equal(r.errors,50)
assert.equal(r.warnings,50)
const actual=new Map(r.issues.map(i=>[i.path,i.code]))
for(let i=0;i<10000;i+=100) assert.equal(actual.get('/task~1'+i),i%200===0?'stale':'placeholder')
console.log('10000 keys: verified 50 errors, 50 warnings, all paths correct ('+elapsed.toFixed(1)+' ms, single run)')
