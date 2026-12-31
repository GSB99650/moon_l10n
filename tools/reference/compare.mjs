import {parse,TYPE} from '@formatjs/icu-messageformat-parser'
import sprintfJS from 'sprintf-js'
import assert from 'node:assert/strict'
import {diff_json, repair_placeholder} from '../../dist/bridge.mjs'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'

const run=m=>JSON.parse(diff_json(JSON.stringify(m)))
const pair=(mode,x,y)=>run({mode,source:{x},locales:[{locale:'en',target:{x:y}}]})
let seed=0x5eeda11
const pick=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n}

// Compare the contracts in the reference AST, ignoring translatable literals.
function shape(tree){
  return tree.filter(n=>n.type!==TYPE.literal).map(n=>JSON.stringify([
    n.type,n.value,n.pluralType,Object.entries(n.options||{}).sort(([a],[b])=>a.localeCompare(b))
      .map(([k,v])=>[k,shape(v.value)])])).sort()
}
const ast=s=>shape(parse(s,{ignoreTag:true,requiresOtherClause:true}))
const invalid=['{n, plural, one {#}}','{x, select, other {a} other {b}}','{a','{n, plural, = {x} other {}}','{x, what}']
for(const x of invalid){
  assert.throws(()=>ast(x))
  assert.equal(pair('icu',x,x).locales[0].diagnostics[0].code,'icu_syntax')
}
for(let i=0;i<180;i++){
  const name='user'+pick(37)
  const type=pick(2)?'plural':'selectordinal'
  const src="It's '{ok}' {role,select, admin {{n,"+type+",one {# {"+name+"}} other {# {day,date}}}} other {{a} {b}}}"
  const dst=[src.replace('ok','好'),src.replace(name,'other'),src.replace('{a} {b}','{b}{a}'),
    src.replace('# {day,date}','{day,time}'),src.replace('admin','guest'),src.replace('{b}','{b}{b}')][i%6]
  const expected=JSON.stringify(ast(src))===JSON.stringify(ast(dst))
  assert.equal(pair('icu',src,dst).errors===0,expected,src)
}
// Use the actual sprintf-js formatter as an independent oracle on the
// overlapping grammar. Distinct sentinels make reordering observable.
const specs=['%s','%d','%i','%f','%u','%04d','%+d','%.2f','%1$s','%2$d','%1$08.3f']
for(const spec of specs){
  const s='%% '+spec
  const rendered=sprintfJS.sprintf(s,13.25,79)
  assert.notEqual(rendered,'% ')
  assert.equal(pair('printf',s,'%%').errors,1,s)
  assert.equal(pair('printf',s,s).errors,0,s)
  assert.equal(pair('plain',s,'').errors,1) // empty is independent of syntax
}
for(const [a,b] of [['%s %d','%d %s'],['%2$d%1$s','%1$s%2$d'],['%s%s','%s']]){
  const outputs=[a,b].map(fmt=>sprintfJS.sprintf(fmt,32.75,64))
  assert.notEqual(...outputs)
  assert.equal(pair('printf',a,b).errors,Number(!a.includes('$')))
}
for(let i=0;i<100;i++){
  const x='{x'+i+'}',y='{y'+i+'}'
  const fixed=repair_placeholder(x,'译文 '+y)
  assert.equal(fixed,'译文 '+x)
  assert.equal(repair_placeholder(x,fixed),'')
  assert.equal(pair('named',x+x+y,y+x+x).errors,0)
  assert.equal(pair('named',x+x+y,y+x).errors,1)
}
// Generate nested snapshots with known outcomes, independent of MoonBit.
const source={}, previousSource={}, locales=[], expected={}
for(let i=0;i<100;i++){
  const k='~/🌙'+i
  source[k]=['New {name} '+i]
  previousSource[k]=['Old {name} '+i]
}
for(const locale of ['zh','ja','es']){
  const target={},previousTarget={},issues=[]
  for(const [key] of Object.entries(source)){
    const text=locale+' {name}', choice=pick(5), path='/~0~1'+key.slice(2)
    previousTarget[key]=[text]
    if(choice!==0)target[key]=[['',text,'{wrong}','',text+'!'][choice]]
    if(choice<4)issues.push([path+(choice?'/0':''),['missing','stale','placeholder','empty'][choice]])
  }
  locales.push({locale,target,previousTarget})
  expected[locale]=issues.sort()
}
const m={source,previousSource,locales}, actual=run(m)
for(const l of actual.locales)assert.deepEqual(l.diagnostics.map(d=>[d.path,d.code]).sort(),expected[l.locale])
const dir=mkdtempSync(join(tmpdir(),'ml-diff-'))
try{
  const file=join(dir,'release.json')
  writeFileSync(file,JSON.stringify(m))
  for(const [program,entry] of [[process.execPath,'dist/cli.mjs'],['moonrun','dist/moonl10n.wasm']]){
    const p=spawnSync(program,[entry,'diff',file],{encoding:'utf8'})
    assert.equal(p.status,1,p.stderr)
    assert.deepEqual(JSON.parse(p.stdout),actual)
  }
}finally{rmSync(dir,{recursive:true})}
console.log('FormatJS 185 pairs, sprintf-js 14 cases, 100 repair/reorder sets and 300 seeded history cells passed')
