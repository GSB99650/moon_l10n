import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

const en='examples/en.json', zh='examples/zh.json', ja='examples/ja.json'
const prev=['--previous','examples/en.old.json','examples/zh.old.json']
const rev=['examples/review/en.json','examples/review/zh.json','--previous',
  'examples/review/en.old.json','examples/review/zh.json']
const tmp=mkdtempSync(join(tmpdir(),'l10n-parity-'))
function run(command, args, code) {
  const r=spawnSync(command,args,{encoding:'utf8',maxBuffer:8*1024*1024})
  assert.equal(r.status,code,JSON.stringify({args,message:r.error?.message,stderr:r.stderr,stdout:r.stdout.slice(0,200)}))
  return JSON.parse(r.stdout)
}
try {
  const utf=join(tmp,'目录 文件.json'), invalid=join(tmp,'invalid.json')
  writeFileSync(utf,'\uFEFF{"🌙/~":["{姓名}","价格 %.2f"]}')
  writeFileSync(invalid,Buffer.from([0x7b,0xff,0x7d]))
  function file(name,text) {
    const path=join(tmp,name+'.json')
    writeFileSync(path,text)
    return path
  }
  const nested=n=>'{"x":'+'['.repeat(n-1)+'0'+']'.repeat(n-1)+'}'
  const deep=file('over',nested(1501)), boundary=file('limit',nested(256))
  const duplicate=file('dup','{"a":0,"\\u0061":1}')
  const price=file('price','{"cost":"%3$*1$.*2$f","list":["%*.*f %lld","%@"]}')
  const changed=file('changed','{"cost":"%3$*2$.*1$f","list":["%f %d","名称"]}')
  const release='examples/release.json'
  const prose=file('plain',JSON.stringify({source:{offer:'100%free'},mode:'plain',locales:[{locale:'zh',target:{offer:'完全免费'}}]}))
  const policy=file('policy',JSON.stringify({source:{},policy:{critical:['/legal']},locales:[{locale:'zh',target:{}}]}))
  const cases=[
    [1,'diff',release],[0,'diff',prose],[1,'diff',policy],[2,'diff',duplicate],
    [0,boundary,boundary], [2,deep,deep], [2,'--batch',en,zh,deep],
    [2,...rev,'--reviews',deep], [2,en,duplicate], [1,price,changed], [0,price,price],
    [0,en,ja], [1,en,zh], [1,en,zh,...prev], [0,en,'examples/zh.fixed.json',...prev,'--strict'],
    [0,'--batch',en,'examples/zh.fixed.json',ja], [1,'--batch',en,zh,ja],
    [1,...rev,'--strict'], [0,...rev], [0,...rev,'--reviews','examples/review/decisions.json','--strict'],
    [0,utf,utf], [2,en,invalid], [2,'--batch',en,zh,invalid],
    [2,en,zh,...prev,'--reviews',utf]
  ]
  for(const [code,...args] of cases) {
    const expected=run(process.execPath,['dist/cli.mjs',...args,'--json'],code)
    const actual=run('moonrun',['dist/moonl10n.wasm',...args],code)
    assert.deepEqual(actual,expected)
  }
  for(const flag of ['--html','--csv','--tasks']){
    const reports=[[process.execPath,'dist/cli.mjs'],['moonrun','dist/moonl10n.wasm']].map(([exe,entry])=>{
      const p=spawnSync(exe,[entry,'diff',release,flag],{encoding:'utf8'})
      assert.equal(p.status,1)
      return p.stdout.replaceAll('\r\n','\n').trim()
    })
    assert.equal(reports[0],reports[1])
  }
  const missing=run('moonrun',['dist/moonl10n.wasm',en,join(tmp,'missing.json')],2)
  assert.equal(missing.file,'target')
  assert.ok(!missing.error.includes(tmp))
  console.log('Wasm vs Node.js: '+cases.length+' report and exit-code comparisons passed')
} finally { rmSync(tmp,{recursive:true,force:true}) }
