// Read-only projection. Keep the raw manifest intact for the MoonBit parser.
function bindQuality(){
  const panel=el('overview'), source=el('origin'), content=el('qResult')
  const labels={missing:'缺少字段',extra:'多余字段',empty:'译文为空',type:'类型不符',placeholder:'占位符',stale:'待复核',icu_syntax:'ICU 语法',icu_structure:'ICU 结构'}
  let manifest, rows=[], generation=0
  const tips=new Map([
    ['missing','请添加对应的字段或数组项。'],['extra','请先确认项目不再使用此字段，再移除。'],
    ['stale','原文已变更，译文仍沿用旧版本。请修改或复核。'],['empty','请补充译文，不能只含空白字符。'],
    ['placeholder','请核对参数名称、格式和出现次数。'],['type','请保持 JSON 值的类型与原文一致。']
  ])
  function filterRows(){
    const path=el('qpath').value.toLowerCase()
    const selected=rows.filter(r=>r.path.toLowerCase().includes(path)
      && (!el('qlang').value || r.locale===el('qlang').value)
      && (!el('qcode').value || r.code===el('qcode').value)
      && (!el('qseverity').value || r.severity===el('qseverity').value))
    el('qcount').textContent='匹配 '+selected.length+' 条问题'+(selected.length>100?'，显示前 100 条':'')
    el('qrows').replaceChildren(...selected.slice(0,100).map(d=>{
      const line=node('div','qLine '+d.severity,'')
      const tip=tips.get(d.code)
      const reason=tip?tip+(['placeholder','type'].includes(d.code)?' '+d.reason:''):d.reason+' — '+d.suggestion
      line.append(node('b','',d.locale+' · '+labels[d.code]),node('code','',d.path),
        node('span','',(d.file==='source'?'原文':'译文')+(d.code.startsWith('icu')?' +'+d.position:'')+' · '+reason))
      return line
    }))
  }
  function draw(text,name,current=false){
    generation++
    content.hidden=true
    el('currentOptions').hidden=!current
    for(const id of ['allLocales','useCurrent','useDemo'])buttonState(el(id),id==='useDemo'&&text===releaseSample)
    manifest=text
    if(!text){source.textContent=name;return}
    const r=JSON.parse(engine.diff(text))
    if(r.error){source.textContent=name+' · '+r.file+' · '+r.error;return}
    source.textContent=name+'　/　'+r.errors+' 个错误　'+r.warnings+' 个提醒'+(r.blocked?'　·　发布策略未通过':'')
    content.hidden=false
    rows=[]
    const codes=new Map()
    el('score').replaceChildren()
    el('qlang').replaceChildren(new Option('全部语言',''))
    for(const q of r.locales){
      const total=q.complete+q.pending+q.review+q.invalid
      const rate=total?Math.floor(q.complete*100/total):0
      const card=node('div','qCard',''), title=node('div','row','')
      title.append(node('b','',q.locale),node('strong','',total?rate+'%':'无文案'))
      const bar=document.createElement('progress')
      bar.max=total||1;bar.value=q.complete
      card.append(title,bar,node('div','','完成 '+q.complete+' / '+total+'　待译 '+q.pending+'　待复核 '+q.review+'　异常 '+q.invalid))
      if(q.blocked.length)card.append(node('small','fail',q.blocked.join(' · ')))
      el('score').append(card)
      el('qlang').add(new Option(q.locale,q.locale))
      for(const d of q.diagnostics) rows.push({...d,locale:q.locale})
      for(const [code,n] of Object.entries(q.counts))codes.set(code,(codes.get(code)||0)+n)
    }
    el('qcode').replaceChildren(new Option('全部类型',''))
    for(const [code,n] of codes)el('qcode').add(new Option(labels[code]+' · '+n,code))
    el('qseverity').value=el('qpath').value=''
    const types={added:'新增',removed:'删除',changed:'修改',type:'类型',parameters:'参数'}
    el('changeCount').textContent='原文变更 '+r.changes.length+' 项　·　疑似移动 '+r.candidates.length+' 项'
    el('timeline').replaceChildren(...r.candidates.slice(0,50).map(h=>node('p','','同文唯一匹配 '+h.confidence+'/100　'+h.from+' → '+h.to)),
      ...r.changes.slice(0,100).map(c=>node('code','',types[c.kind]+'　'+c.path+'　'+c.before+' → '+c.after)))
    if(r.changes.length>100||r.candidates.length>50)el('timeline').append('更多内容请导出 JSON。')
    filterRows()
  }
  function workspace(){
    el('tag').parentElement.hidden=false

    if(!report || report.error)return draw(null,'请补齐工作区文件，或打开版本清单。',true)
    const history=historyBox.checked
    const data='{"mode":'+JSON.stringify(el('syntax').value)+',"source":'+docs[0]+
      (history?',"previousSource":'+docs[2]:'')+',"locales":[{"locale":'+JSON.stringify(el('tag').value)+',"target":'+docs[1]+
      (history?',"previousTarget":'+docs[3]+',"reviews":'+JSON.stringify({version:1,records}):'')+'}]}'
    draw(data,'工作区 · '+names[1],true)
    buttonState(el('useCurrent'),true)
  }
  function projectReport(){
    try{draw(fullManifest(el('syntax').value),'全部语言 · '+el('syntax').selectedOptions[0].text,true)}
    catch{draw(null,'请补齐各语种的文件并修复 JSON 后重试。')}
    el('tag').parentElement.hidden=true
    buttonState(el('allLocales'),true);buttonState(el('useCurrent'),false)
  }
  el('quality').onclick=()=>{
    el('tag').value=localeOf(names[1])
    if(languages.length>1)projectReport();else workspace()
    panel.showModal()
  }
  el('allLocales').onclick=projectReport
  el('dismiss').onclick=()=>panel.close()
  panel.onclose=()=>{generation++;manifest=null;rows=[]}
  el('useCurrent').onclick=el('tag').onchange=workspace
  el('syntax').onchange=()=>el('tag').parentElement.hidden?projectReport():workspace()
  el('useDemo').onclick=()=>draw(releaseSample,'双语示例 · ICU')
  el('template').onclick=()=>download('release.json',releaseSample)
  el('manifest').onchange=async e=>{
    const f=e.target.files[0]
    e.target.value=''
    if(!f)return
    draw(null,'读取中…')
    const g=generation
    if(f.size>33554432)return draw(null,'清单超过 32 MiB，请分批检查。')
    try{
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
      if(g===generation)draw(text,f.name)
    }catch{if(g===generation)draw(null,'无法读取 UTF-8 文件')}
  }
  for(const id of ['qlang','qcode','qseverity','qpath'])el(id).oninput=filterRows
  for(const b of el('exports').querySelectorAll('button'))b.onclick=()=>{
    const format=b.dataset.format
    download('moonl10n-'+(format==='tasks'?'tasks.json':'quality.'+format),engine.export(manifest,format))
  }
}
