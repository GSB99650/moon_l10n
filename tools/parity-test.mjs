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
  const cases=[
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
  const missing=run('moonrun',['dist/moonl10n.wasm',en,join(tmp,'missing.json')],2)
  assert.equal(missing.file,'target')
  assert.ok(!missing.error.includes(tmp))
  console.log('Wasm vs Node.js: '+cases.length+' report and exit-code comparisons passed')
} finally { rmSync(tmp,{recursive:true,force:true}) }
