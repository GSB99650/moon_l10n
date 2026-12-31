import {copyFileSync, readFileSync, mkdirSync, writeFileSync} from 'node:fs'
// Normalize repository files before embedding JSON as escaped JS strings.
// User imports are read separately and retain their original line endings.
const read = file => readFileSync(file,'utf8').replaceAll('\r\n','\n')
const bridge=read('_build/js/release/build/bridge/bridge.js')
const map=bridge.match(/export\s*\{([^}]+)\}/)
if (!map) throw Error('Expected ESM export block in bridge')
const names={}
for(const field of map[1].split(',')){
  const [id,alias=id]=field.trim().split(/\s+as\s+/)
  names[alias]=id
}
if(!names.check_json || !names.compare_json || !names.review_json || !names.repair_placeholder || !names.suggest_number || !names.reusable_translation) throw Error('Missing JS bridge functions')
const data=['en','zh','en.old','zh.old','zh.fixed','review/en','review/zh','review/en.old','ja','fr'].map(n=>read('examples/'+n+'.json').trim())
const body = [
  bridge,
  'const engine = {span:'+names.revision_span+',plan:'+names.plan_json+',diff:'+names.diff_json+',export:'+names.export_report+',check:'+names.check_json+',compare:'+names.compare_json+',review:'+names.review_json+',repair:'+names.repair_placeholder+',number:'+names.suggest_number+',reuse:'+names.reusable_translation+'};',
  'const samples = '+JSON.stringify(data)+';',
  read('web/locations.js'),
  read('web/reviews.js'),
  read('web/translate.js'),
  read('web/workspace.js'),
  read('web/repairs.js'),
  'const releaseSample='+JSON.stringify(read('examples/release.json'))+';',
  read('web/quality.js'),
  read('web/project.js'),
  read('web/import.js'),
  read('web/walkthrough.js'),
  read('web/showcase.js'),
  read('web/ui.js')
].join('\n').replace(/<\/script/gi,'<\\/script')
const license = read('LICENSE')+'\n'+read('THIRD_PARTY.md')+'\n'+read('LICENSE-core.txt')
const html=read('web/index.html').replace('<!--SKY-->',()=>read('web/moon.svg')).replace('/*STYLE*/',()=>read('web/style.css')+'\n'+read('web/dashboard.css')+'\n'+read('web/showcase.css')+'\n'+read('web/walkthrough.css')).replace('{{VERSION}}',JSON.parse(read('package.json')).version).replace('/*APP*/',()=>body).replace('<!--LICENSE-->',()=>'<!--'+license.replaceAll('--','- -')+'-->')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/MoonL10n.html',html)
writeFileSync('dist/bridge.mjs',bridge)
writeFileSync('dist/cli.mjs', read('cli.mjs').replace('./_build/js/release/build/bridge/bridge.js','./bridge.mjs'))
copyFileSync('_build/wasm/release/build/cmd/check/check.wasm','dist/moonl10n.wasm')
