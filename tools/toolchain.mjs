import {execFileSync} from 'node:child_process'
const run=(cmd,...args)=>execFileSync(cmd,args,{stdio:'inherit'})
const versions=execFileSync('moon',['version','--all'],{encoding:'utf8'})
console.log(versions)
const m=versions.match(/moonc v?(\d+)\.(\d+)\.(\d+)(?:-([^+\s]+))?/)
if (!m || Number(m[1])<1 || (m.slice(1,4).join('.')==='1.0.0' && m[4] && !/^rc\.?[1-9]\d*$/.test(m[4]))) throw Error('Expected stable toolchain with moonc >= 1.0.0-rc1')
run('moon','fmt','--check')
run('moon','info')
for(const target of ['wasm-gc','js','wasm']){
  run('moon','check','--target',target,'--deny-warn')
  run('moon','build','--target',target,'--deny-warn')
}
