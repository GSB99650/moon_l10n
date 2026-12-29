// Local benchmark. Compare the same corpus and engine in a single process.
import assert from 'node:assert/strict'
import {check_json,check_many_json} from '../dist/bridge.mjs'
const a = {}, b = {}
for (let i=0; i<3000; i++) {
  const key = 'product/'+i
  a[key] = {name:'Item '+i+' for {user}',price:'%1$08.2f x %2$d',count:'{n} left'}
  b[key] = {name:'{user} 的商品 '+i,price:'%2$d 件，单价 %1$08.2f',count:'剩余 {n} 件'}
}
const src = JSON.stringify(a)
const targets = Array.from({length:6},(_,i)=>{
  b['product/'+i].count = '有 {total} 件'
  return JSON.stringify(b)
})
const singles = ()=>targets.map(t=>check_json(src,t))
const batch = ()=>check_many_json(src,targets)
const expected = singles().map(s=>JSON.parse(s))
assert.deepEqual(JSON.parse(batch()).reports, expected)
const times=[[],[]]
for(let i=0;i<7;i++){
  for(const mode of i%2?[1,0]:[0,1]){
    const start=performance.now()
    const out=mode?batch():singles()
    const dt=performance.now()-start
    assert.deepEqual(mode?JSON.parse(out).reports:out.map(s=>JSON.parse(s)),expected)
    times[mode].push(dt)
  }
}
const median=times.map(v=>v.sort((a,b)=>a-b)[3])
console.log('9000 strings x 6 targets. Median of 7, ms:',{singles:median[0],batch:median[1]})
