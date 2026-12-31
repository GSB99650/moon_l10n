import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {compare_json} from '../dist/bridge.mjs'
const [,,dir,count]=process.argv
const files=['source','target','old-source','old-target']
if(dir){
  const t=performance.now()
  const input=files.map(f=>readFileSync(join(dir,f+'.json'),'utf8'))
  const r=JSON.parse(compare_json(...input))
  const ms=performance.now()-t
  assert.equal(r.errors,Number(count)/200)
  assert.equal(r.warnings,Number(count)/200)
  console.log(JSON.stringify({fields:Number(count),ms:+ms.toFixed(1),peakMiB:+(process.resourceUsage().maxRSS/1024).toFixed(1),errors:r.errors,warnings:r.warnings}))
}else{
  const root=mkdtempSync(join(tmpdir(),'ml-perf-'))
  try{
    for(const n of [10000,50000,100000]){
      for(const [index,file] of files.entries()){
        const data={}
        for(let i=0;i<n;i++) data['task/'+i]=index%2?
          ((index===1&&i%200===100?'{wrong}':'{user}')+' 的任务 '+i):
          ((index===0&&i%200===0?'New ':'')+'Item '+i+' {user}')
        writeFileSync(join(root,file+'.json'),JSON.stringify(data))
      }
      for(let i=0;i<3;i++)execFileSync(process.execPath,[fileURLToPath(import.meta.url),root,String(n)],{stdio:'inherit'})
    }
  }finally{rmSync(root,{recursive:true})}
}
