// The editor holds the current target. Other targets retain their own raw
// buffer, history, decisions and undo stacks. Source files are shared.
let home=false, languages=[], selectedLanguage=0, dashboardResult=null
const allIcons={
  arrow:'M4 12h16m-6-6 6 6-6 6',
  alert:'M12 2 1 21h22L12 2zm0 7v5m0 3v.1',
  check:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M7 12l3 3 7-7',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14',
  translate:'M3 5h12M9 2v3M12 5Q11 13 3 16M5 8q2 5 7 7M12 21l5-12 5 12M14 17h6',
  overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  list:'M9 5h12M9 12h12M9 19h12M3 5l1 1 2-2M3 12l1 1 2-2M3 19l1 1 2-2',
  code:'m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  safe:'M12 2 3 6v6q1 7 9 10 8-3 9-10V6z M8 12l3 3 5-6',
  save:'M4 3h12l5 5v12q0 1-1 1H4q-1 0-1-1V4q0-1 1-1 M7 3v6h9V3M7 21v-7h10v7',
  folder:'M2 18V6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2M2 10h20',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3M12 17v.1',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  paste:'M9 5H6Q4 5 4 7v13q0 1 2 1h12q2 0 2-1V7q0-2-2-2h-3M9 3h6v4H9zM8 12h8m-8 4h5',
  file:'M4 4q0-2 2-2h8l6 6v12q0 2-2 2H6q-2 0-2-2zM14 2v7h6M8 13h8m-8 4h5',
  chart:'M3 20V4m0 16h18M8 16v-5m5 5V4m5 12V8',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  undo:'M8 5l-5 5 5 5M3 10h11a6 6 0 0 1 0 12',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  wand:'M3 18 15 6l4 4L7 22zM12 9l4 4M6 2v6M3 5h6M20 2v3m-1.5-1.5h3M19 16v6m-3-3h6'
}
function drawIcons(){
  for(const el of document.querySelectorAll('[data-icon]')){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    const path=document.createElementNS(svg.namespaceURI,'path')
    path.setAttribute('d',allIcons[el.dataset.icon])
    svg.setAttribute('class','icon')
    svg.setAttribute('viewBox','0 0 24 24')
    svg.setAttribute('aria-hidden','true')
    svg.append(path)
    el.replaceWith(svg)
  }
}
function localeOf(name){
  return name.replace(/\.json$/i,'').replace(/\.old$/i,'').trim()||'target'
}
function localeName(tag){
  const names=new Map([['zh','简体中文'],['zh-cn','简体中文'],['zh-tw','繁體中文'],['en','英语'],['fr','法语'],['ja','日语'],['ko','韩语'],['de','德语'],['es','西班牙语']])
  return names.get(tag.toLowerCase())||tag
}
function languageFile(name,text,prior=null,oldName=''){
  return {name,text,prior,oldName,records:[],history:prior!==null}
}
function syncLanguage(){
  if(!languages.length) languages=[languageFile(names[1],docs[1])]
  Object.assign(languages[selectedLanguage],{name:names[1],text:docs[1],prior:docs[3],oldName:names[3],
    history:historyBox.checked,records,modified:modified.has(1),modifiedOld:modified.has(3)})
}
function switchLanguage(index){
  if(index===selectedLanguage || imports.some(Boolean))return
  syncLanguage()
  const prev=languages[selectedLanguage]
  prev.undo=undoSteps.slice()
  prev.redo=redoSteps.slice()
  prev.message=el('repairNotice').textContent
  clearRepair()
  resetReviews()
  selectedLanguage=index
  const next=languages[index]
  docs[1]=next.text;docs[3]=next.prior
  names[1]=next.name;names[3]=next.oldName
  records=next.records
  historyBox.checked=next.history
  for(const i of [1,3]) {
    revisions[i]++
    if(i===1?next.modified:next.modifiedOld)modified.add(i)
    else modified.delete(i)
  }
  undoSteps.push(...(next.undo||[]))
  redoSteps.push(...(next.redo||[]))
  el('undoRepair').hidden=!undoSteps.length
  el('redoRepair').hidden=!redoSteps.length
  el('repairNotice').textContent=next.message||''
  filter=0;el('search').value=''
  selectPage(0)
  refresh()
}

// Build the manifest out of the original JSON slices. A draft must be a
// whole document before embedding it. Never stringify parsed JSON numbers.
function fullManifest(mode='auto',targets=languages,inputs=docs){
  const raw=text=>{
    if(typeof text!=='string' || !text.trimStart().startsWith('{'))throw Error('缺少 JSON 对象')
    JSON.parse(text)
    return text
  }
  const list=targets.map(l=>{
    const prev=l.history?',"previousTarget":'+raw(l.prior)+',"reviews":'+JSON.stringify({version:1,records:l.records}):''
    return '{"locale":'+JSON.stringify(localeOf(l.name))+',"target":'+raw(l.text)+prev+'}'
  })
  const history=targets.some(l=>l.history)?',"previousSource":'+raw(inputs[2]):''
  return '{"mode":'+JSON.stringify(mode)+',"source":'+raw(inputs[0])+history+',"locales":['+list.join(',')+']}'
}
function overviewData(){
  if(dashboardResult)return dashboardResult
  try{
    if(!report || report.error)throw Error()
    const r=JSON.parse(engine.diff(fullManifest()))
    if(r.error)return {error:'请检查语言名称、文件格式和清单大小 · '+r.error}
    dashboardResult=r
    return r
  }catch{return {error:'请在 JSON 编辑中补齐或修正文件'}}
}
function drawProject(){
  document.body.dataset.page=home?'home':inTable&&!offset?'table':'editor'
  const blank=el('blank')
  const next=home?document.querySelector('.dropHint'):el('addFiles')
  if(blank.nextElementSibling!==next)next.before(blank)
  buttonState(el('homeMode'),home)
  el('projectName').textContent=home?'翻译概览':inTable&&!offset?'译文清单':'JSON 编辑'
  el('samplePill').hidden=!demo
  el('sourceName').textContent=names[0]||'原文未命名'
  el('viewSource').hidden=!home
  el('viewSource').disabled=!docs[0]||!!imports[0]
  el('sourceHeading').textContent=names[0]
  el('targetHeading').textContent=names[1]
  const picker=el('localePicker')
  picker.replaceChildren(...languages.map((l,i)=>new Option(l.name||'当前译文',i)))
  picker.value=selectedLanguage
  picker.hidden=home||languages.length<2
  picker.disabled=imports.some(Boolean)
  el('activeLanguage').textContent=home&&names[1]?localeName(localeOf(names[1])):''
  el('taskHint').textContent=inTable&&!offset?'编辑后会自动重新检查。':'点击问题查看 JSON 位置。'
  el('tasksFile').hidden=!home
  if(!home)return
  const result=overviewData(),stats=[0,0,0,0],box=el('languages')
  el('tasksFile').disabled=!!result.error||!result.tasks.length
  el('taskHint').textContent=result.error?'请先修正文件。':'点击文案定位到 JSON。多余字段不计入原文完成率。'
  box.replaceChildren()
  for(const [i,l] of languages.entries()){
    const tag=localeOf(l.name),q=result.locales?.[i]
    const line=node('button','language','')
    line.disabled=imports.some(Boolean)
    buttonState(line,i===selectedLanguage)
    line.onclick=()=>{
      switchLanguage(i)
      if(el('report').getBoundingClientRect().top>innerHeight-180)el('report').scrollIntoView({block:'start'})
    }
    const code=tag.split(/[-_]/)[0].toLowerCase()
    const badge=node('span','flag',code.toUpperCase().slice(0,2))
    if(['zh','ja','fr','en','de','es'].includes(code)){
      badge.dataset.flag=code
      badge.textContent=code==='zh'?'★':code==='en'?'EN':''
      if(code==='zh')for(let i=0;i<4;i++)badge.append(node('i','','★'))
    }
    const title=node('span','languageTitle',localeName(tag))
    title.append(node('small','',l.name||'粘贴内容'))
    const bar=node('span','progressTrack',''),fill=node('span','progressFill','')
    let pct='—',issues='未检查'
    if(q){
      const fields=[q.complete,q.pending,q.review,q.invalid]
      const total=fields.reduce((s,n)=>s+n,0)
      fields.forEach((n,j)=>stats[j]+=n)
      if(total)pct=Math.floor(q.complete*100/total)+'%'
      issues=q.diagnostics.length?q.diagnostics.length+' 个问题':'全部通过'
      line.title=q.complete+' / '+total+' 条文案已完成'
    }
    fill.style.width=pct==='—'?'0%':pct
    bar.append(fill)
    line.append(badge,title,bar,node('b','rate',pct),node('span',issues==='全部通过'?'done':'problems',issues),node('span','chev','›'))
    box.append(line)
  }
  const total=stats.reduce((a,b)=>a+b,0)
  el('languagesHint').textContent=languages.length>1?'点击语言切换译文':'当前译文'
  el('amount').textContent=result.error?'未完成检查':languages.length+' 种语言 · '+total+' 条文案'
  el('percent').textContent=total?Math.floor(stats[0]*100/total)+'%':'—'
  const colors=['#7255ed','#41bcb0','#f6ae42','#f37b82']
  const legend=el('legend'),stops=[]
  legend.replaceChildren()
  let pos=0
  for(const [i,n] of stats.entries()){
    const row=node('div','','')
    const dot=node('i','','')
    dot.style.background=colors[i]
    row.append(dot,['已完成','待翻译','待复核','格式异常'][i],node('b','',result.error?'—':n))
    legend.append(row)
    if(!n)continue
    const end=pos+360*n/total
    stops.push(colors[i]+' '+pos+'deg '+(end-Math.min(2,(end-pos)*.1))+'deg','white 0 '+end+'deg')
    pos=end
  }
  el('dial').style.background=total?'conic-gradient('+stops.join(',')+')':'#ebeef8'
  if(result.error)legend.replaceChildren(node('p','fail',result.error))
}
// Use the original buffer for downloads. Textareas normalize line endings.
function bindSourcePreview(){
  const modal=el('sourceDialog'),preview=el('sourcePreview')
  const current=el('sourceNow'),previous=el('sourceOld')
  function show(index){
    const sample=document.body.classList.contains('showcase')
    const text=sample?samples[index]:docs[index],name=sample?(index?'en.old.json':'en.json'):names[index]
    buttonState(current,index===0)
    buttonState(previous,index===2)
    el('previewName').textContent=name||'原文未命名'
    preview.value=text
    preview.scrollTop=preview.scrollLeft=0
    el('downloadSource').onclick=()=>download(index?'source.old.json':'source.json',text)
  }
  el('exampleSource').onclick=el('viewSource').onclick=()=>{
    previous.hidden=!document.body.classList.contains('showcase')&&(!docs[2]||!!imports[2])
    show(0)
    modal.showModal()
  }
  current.onclick=()=>show(0)
  previous.onclick=()=>show(2)
  el('closeSource').onclick=()=>modal.close()
  modal.onclose=()=>{
    preview.value=''
    el('downloadSource').onclick=null
  }
}
function showHome(){
  home=true
  inTable=false
  if(offset){selectPage(0);paintEditors()}
  window.scrollTo(0,0)
  render()
}
function spanText(container,a,b,showNew){
  const diff=JSON.parse(engine.span(a,b))
  container.replaceChildren(diff.prefix,node('mark',showNew?'new':'old',showNew?diff.inserted:diff.removed),diff.suffix)
}
function drawTask(item){
  const passed=item.code==='ok'
  const [title,why]=passed?['检查通过','符合当前检查规则']:describe(item)
  const row=node('div','task','')
  const pair=node('div',passed?'pair':'pair issue','')
  const src=node('span','copy',item.source??'原文无此字段')
  const dst=node('span','copy',item.target??'未添加')
  if(item.code==='empty'||item.code==='missing'){
    dst.classList.add('faint')
    dst.textContent=item.code==='empty'?'译文为空':'尚未翻译'
  }
  if(item.code==='stale'){
    const prior=node('small','previous','')
    spanText(prior,item.actual,item.expected,false)
    const current=node('span','','')
    spanText(current,item.actual,item.expected,true)
    src.replaceChildren(prior,current)
    const next=engine.number(item.source,item.target,item.actual,item.target)
    if(next)spanText(dst,item.target,next,false)
  }else if(item.code==='placeholder'){
    for(const [cell,token] of [[src,item.expected],[dst,item.actual]]){
      const at=cell.textContent.indexOf(token)
      if(!token||at<0)continue
      const text=cell.textContent
      cell.replaceChildren(text.slice(0,at),node('mark',cell===src?'new':'old',token),text.slice(at+token.length))
    }
  }
  const source=node('button','sourceCell','')
  source.disabled=item.source===null
  source.title=source.disabled?'原文无此字段':'定位到原文 JSON'
  source.onclick=()=>locate(item,0)
  source.append(src,node('code','',item.path))
  const target=node('button','targetCell','')
  target.disabled=item.target===null
  target.title=target.disabled?'译文无此字段':'定位到译文 JSON'
  target.onclick=()=>locate(item,1)
  target.append(dst)
  pair.append(source,target)
  const result=node('div','resultCell','')
  const tag=node('button','tag '+(passed?'pass':item.code),title)
  tag.title=why+' · 查看 JSON'
  tag.onclick=()=>locate(item)
  tag.setAttribute('aria-label',title+' '+item.path+'，定位 JSON')
  result.append(tag)
  const controls=node('div','entryActions','')
  if(item.editable)controls.append(rowAction(item))
  else{
    const view=node('button','editEntry','定位')
    view.onclick=tag.onclick
    controls.append(view)
  }
  if(item.code==='stale')controls.append(reviewButton(item))
  result.append(controls)
  row.append(pair,result)
  return row
}
