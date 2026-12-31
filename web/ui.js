const el = id => document.getElementById(id)
const historyBox = el('history'), list = el('list'), filters = [...el('filters').children]
const keys = ['src','dst']
const types = {string:'字符串',number:'数字',boolean:'布尔值',array:'数组',object:'对象',null:'null'}
const sides = ['当前原文','当前译文','上一版原文','上一版译文']
const roles = ['source','target','previousSource','previousTarget']
const chunk = 80
let docs, names, report, demo, dirty, offset = 0, filter = 0, limit = chunk
const revisions = [0,0,0,0], positions = [null,null]
// Keep editable text available on read failure, but invalidate its report
// until the user explicitly accepts the previous text or supplies new input.
const imports = Array(4).fill(null)
const modified = new Set()

function node(tag,cls,txt) {
  const n = document.createElement(tag)
  n.className = cls
  n.textContent = txt
  return n
}

function buttonState(button, active) {
  button.classList.toggle('active',active)
  button.setAttribute('aria-pressed',String(active))
}

function refresh() {
  syncLanguage()
  dashboardResult=null
  positions.fill(null)
  catalogView=null
  limit = chunk
  const notice = el('historyNotice')
  notice.replaceChildren()
  const missing = []
  for (let i=0;i<(historyBox.checked?4:2);i++) {
    if (imports[i]==='reading') notice.append('正在读取'+sides[i]+'。')
    else if (imports[i]==='failed') {
      notice.append(sides[i]+'读取失败，请重新导入 UTF-8 文件或直接编辑。')
      if (docs[i]!==null) {
        const restore = node('button','','沿用原有的'+sides[i])
        restore.onclick = ()=>{imports[i]=null; refresh()}
        notice.append(restore)
      }
    } else if (docs[i]===null) missing.push(sides[i])
  }
  if (missing.length) notice.append('请导入或粘贴'+missing.join('、')+'。')
  notice.hidden = !notice.hasChildNodes()
  report = !notice.hidden ? null : JSON.parse(
    !historyBox.checked ? engine.check(docs[0],docs[1]) :
    records.length ? engine.review(...docs,JSON.stringify({version:1,records})) : engine.compare(...docs)
  )
  paintEditors()
  render()
}

function describe({code,expected:a,actual:b}) {
  switch (code) {
    case 'placeholder': return ['占位符不符',[a&&'译文缺少 '+a,b&&'多出 '+b].filter(Boolean).join('，')]
    case 'empty': return ['译文为空','请补充译文。原文为 “'+a+'”']
    case 'type': return ['类型不符','需要'+types[a]+'，当前为'+types[b]]
    case 'extra': return ['多余字段','原文中没有这个字段，请确认是否仍在使用。']
    case 'missing': return ['缺少字段','请在译文中补充对应的'+types[a]+'。']
    case 'stale': return ['译文待复核','原文由 “'+b+'” 改为 “'+a+'”，译文未变。']
  }
}

function render() {
  list.replaceChildren()
  const r = report
  const blocked = !r || !!r.error
  const table=inTable && !blocked && !offset
  el('tableMode').disabled=blocked
  buttonState(el('tableMode'),table)
  buttonState(el('jsonMode'),!table&&!home)
  drawProject()
  el('taskHead').hidden=!home||blocked||!r.issues.length
  el('editors').hidden=home||table
  el('columns').hidden=!table
  el('leftHeading').textContent='原文'+(names[0]?' · '+names[0]:'')
  el('rightHeading').textContent='当前译文'+(names[1]?' · '+names[1]:'')
  el('saveWork').disabled=imports.some(Boolean) || !docs.some(t=>t!==null)
  visibleRows=[]
  renderReviews(r)
  el('repair').disabled = blocked || !r.issues.length
  el('undoRepair').disabled = el('redoRepair').disabled = imports.some(Boolean)
  el('save').disabled = blocked
  el('download').disabled = blocked
  el('reportTools').hidden = blocked
  el('more').hidden = true
  if (blocked) {
    el('scope').hidden=true
    el('summary').textContent = r ? '无法检查' : '等待输入'
    if (r) list.append(node('div','state fail',sides[roles.indexOf(r.file)]+'格式错误 · '+r.error))
    return
  }
  el('summary').textContent = home?'翻译待办':table?'译文清单':'检查结果'
  const query=el('search').value.trim().toLowerCase()
  const {rows,issues}=catalogRows()
  const candidates=table?rows:issues
  visibleRows=candidates.filter(entry=>matchesRow(entry,query))
  filters.forEach((btn,i)=>{
    buttonState(btn,filter===i)
    btn.textContent=['全部','错误','提醒'][i]+'  '+[candidates.length,r.errors,r.warnings][i]
  })
  el('repair').disabled=!visibleRows.some(item=>item.code!=='ok')
  if(home) {
    const order=['stale','placeholder','missing','empty','type','extra']
    visibleRows.sort((a,b)=>order.indexOf(a.code)-order.indexOf(b.code))
  }
  el('repairLabel').textContent=home?'批量修复':'自动修复'
  const matches=visibleRows.length
  el('scope').hidden=!query && !filter
  el('scope').textContent='当前筛选 '+matches+' 项，自动修复仅处理匹配项。下载译文和报告仍包含全文件。'
  for (const item of visibleRows.slice(0,limit)) {
    if(home){list.append(drawTask(item));continue}
    if (table) {list.append(drawTranslation(item));continue}
    const warning=['extra','stale'].includes(item.code)
    const [label,desc]=describe(item)
    const row=node('button','issue','')
    row.title=item.code==='missing'?'定位到当前原文':'定位到当前译文'
    row.append(node('span','tag'+(warning?' warning':''),label),node('code','',item.path),
      node('span','detail',desc),node('span','locate','定位 ↗'))
    row.onclick=()=>locate(item)
    const group=node('div','reviewRow','')
    group.append(row)
    if (item.editable) group.append(rowAction(item))
    if (item.code==='stale') group.append(reviewButton(item))
    list.append(group)
  }
  if (matches > limit) {
    el('more').hidden = false
    el('more').textContent = '再显示 '+Math.min(chunk,matches-limit)+' 项（共 '+matches+' 项）'
  }
  if (!matches) {
    const msg = table && !rows.length ? '没有可显示的文本字段。' : !table && !r.issues.length ? (r.applied?.length ? '✓ 检查通过，没有待处理的问题。' : '✓ 检查通过，未发现规则范围内的问题。')
      : query ? '当前筛选中没有匹配的文案或路径。' : '本分类下没有问题。'
    list.append(node('div','state',msg))
  }
}

function locate(item) {
  if(home)chooseView(false)
  if (offset) {inTable=false;selectPage(0);paintEditors();render()}
  const idx = item.code === 'missing' ? 0 : 1
  const field = el(keys[idx])
  positions[idx] ??= indexValues(field.value)
  const [start,end] = positions[idx].get(item.path)
  const line = field.value.slice(0,start).split('\n').length
  field.focus({preventScroll:true})
  field.setSelectionRange(start,end)
  field.scrollTop = Math.max(0,(line-1)*parseFloat(getComputedStyle(field).lineHeight)-field.clientHeight/3)
  syncEditor(keys[idx])
  field.scrollIntoView({block:'nearest'})
}

// Paint a read-only layer under the native editor. Source text stays intact.
// Skip large files and invalid JSON so typing and fallback editing stay cheap.
function paintEditors() {
  for (const [i,key] of keys.entries()) {
    const field=el(key)
    const layer=el(key+'Paint')
    const text=field.value
    field.classList.remove('painted')
    layer.replaceChildren()
    if (!report || report.error || (inTable && !offset) || !text || text.length>160000) continue
    const marked=new Map()
    if (!offset) {
      for (const issue of report.issues) {
        if (i!==(issue.code==='missing'?0:1)) continue
        positions[i] ??= indexValues(text)
        const range=positions[i].get(issue.path)
        if (range) marked.set(range[0],['stale','extra'].includes(issue.code)?'hint':'bad')
      }
    }
    const matcher=/"(?:[^"\\]|\\.)*"|true|false|null|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?/g
    let start=0
    const frag=document.createDocumentFragment()
    for (const m of text.matchAll(matcher)) {
      frag.append(text.slice(start,m.index))
      start=m.index+m[0].length
      const type=m[0][0]!=='"'?'literal':/^\s*:/.test(text.slice(start))?'property':'string'
      frag.append(node('span',type+' '+(marked.get(m.index)||''),m[0]))
    }
    frag.append(text.slice(start)+'\n')
    layer.append(frag)
    field.classList.add('painted')
    syncEditor(key)
  }
}

function syncEditor(key) {
  const field=el(key), layer=el(key+'Paint')
  el(key+'Lines').scrollTop=field.scrollTop
  layer.style.height=field.clientHeight+'px'
  layer.style.width=field.clientWidth+'px'
  layer.scrollTop=field.scrollTop
  layer.scrollLeft=field.scrollLeft
}

function updateLines(key) {
  const field = el(key), lines = el(key+'Lines')
  const count = field.value.split('\n').length
  if (Number(lines.dataset.count) !== count) {
    lines.textContent = Array.from({length:count},(_,i)=>i+1).join('\n')
    lines.dataset.count = count
  }
  lines.scrollTop = field.scrollTop
}

function selectPage(idx) {
  offset = idx
  buttonState(el('current'),!idx)
  buttonState(el('older'),!!idx)
  el('repair').hidden = !!idx
  el('older').hidden = !historyBox.checked
  el('mode').textContent = demo ? '内置示例' : '本地文件'
  for (const [i,key] of keys.entries()) {
    el(key).value = docs[idx+i] ?? ''
    el(key+'Name').textContent = names[idx+i]
    updateLines(key)
    el(key).classList.remove("painted")
    el(key+"Paint").replaceChildren()
  }
}

function reset(mode) {
  if (dirty && !confirm('将替换当前编辑的内容，是否继续？')) return false
  home=false
  languages=[];selectedLanguage=0
  inTable=false
  el('workStatus').hidden=true
  window.scrollTo(0,0)
  modified.clear()
  resetReviews()
  clearRepair()
  imports.fill(null)
  for (const id of ['broken','fixed','reviewDemo']) buttonState(el(id),id===mode)
  demo = mode !== 'blank'
  docs = demo ? samples.slice(0,4) : Array(4).fill(null)
  names = demo ? ['en.json','zh.json','en.old.json','zh.old.json'] : Array(4).fill('')
  if (mode === 'fixed') { docs[1]=samples[4]; names[1]='zh.fixed.json' }
  if (mode === 'reviewDemo') {
    docs = [samples[5],samples[6],samples[7],samples[6]]
    names = ['en.json','zh.json','en.old.json','zh.json']
  }
  if(mode==='broken') languages=[languageFile('zh.json',docs[1],docs[3],names[3]),languageFile('ja.json',samples[8]),languageFile('fr.json',samples[9])]
  for (let i=0;i<4;i++) revisions[i]++
  dirty = false
  historyBox.checked = demo
  filter = 0
  el('search').value = ''
  selectPage(0)
  refresh()
  return true
}

for (const [i,key] of keys.entries()) {
  const field = el(key)
  const layer=node('div','paint','')
  layer.id=key+'Paint'
  layer.setAttribute('aria-hidden','true')
  field.before(layer)
  field.onscroll = ()=>syncEditor(key)
  new ResizeObserver(()=>syncEditor(key)).observe(field)
  field.oninput = ()=>{
    reviewEpoch++
    clearRepair()
    modified.add(offset+i)
    revisions[offset+i]++
    imports[offset+i]=null
    dirty = true
    docs[offset+i] = field.value
    updateLines(key)
    refresh()
  }
  // A complete pasted document starts a local workspace; a small edit
  // inside an example leaves its other files available for experimentation.
  field.onpaste = e=>{
    const text = e.clipboardData?.getData('text/plain')
    if (!demo || !text || !text.trimStart().startsWith('{') ||
        field.selectionStart !== 0 || field.selectionEnd !== field.value.length) return
    e.preventDefault()
    const slot = offset+i
    if (!reset('blank')) return
    install(slot,text,'粘贴内容')
  }
  const input=el(key+'File')
  const panel=field.closest('section')
  panel.ondragover=e=>{
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    panel.classList.add('dropping')
  }
  panel.ondragleave=()=>panel.classList.remove('dropping')
  panel.ondrop=e=>{
    panel.classList.remove('dropping')
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    if (e.dataTransfer.files.length!==1) {el('importFiles').click();el('dropPanel').ondrop(e);return}
    loadFile(e.dataTransfer.files[0])
  }
  input.onchange=e=>{
    const f=e.target.files[0]
    e.target.value=''
    if (f) return loadFile(f)
  }
  async function loadFile(f) {
    if(f.size>33554432){alert('文件超过 32 MiB，请拆分后导入。');return}
    const slot = offset+i
    if(!demo && languages.length>1 && !confirm('仅替换当前文件，原文将影响所有语言。继续吗？'))return
    if(!demo && languages.length>1 && slot===1 && languages.some((l,j)=>j!==selectedLanguage&&localeOf(l.name)===localeOf(f.name))){alert('译文文件重名，请改名后重试。');return}
    if (demo && !reset('blank')) return
    if (modified.has(slot) && !confirm('导入将替换已修改的'+sides[slot]+'，是否继续？')) return
    if (slot>=2 && !historyBox.checked) {
      historyBox.checked = true
      selectPage(2)
    }
    const rev = ++revisions[slot]
    reviewEpoch++
    imports[slot]='reading'
    refresh()
    try {
      const txt = new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
      if (rev!==revisions[slot]) return
      if (txt.includes('"MoonL10n-work"')) {
        let format
        try {format=JSON.parse(txt)?.format} catch {}
        if (format==='MoonL10n-work') {
          imports[slot]=null
          refresh()
          alert('这是进度文件，请使用“打开进度”打开。')
          return
        }
      }
      install(slot,txt,f.name)
    } catch {
      if (rev !== revisions[slot]) return
      imports[slot]='failed'
      refresh()
    }
  }
}

function install(slot,text,name) {
  if (slot>=2 && !imports[slot]) {
    historyBox.checked = true
    offset = 2
  }
  imports[slot]=null
  reviewEpoch++
  clearRepair()
  if (name==='粘贴内容') modified.add(slot)
  else modified.delete(slot)
  docs[slot] = text
  names[slot] = name
  dirty = true
  selectPage(offset)
  refresh()
}

function download(name,text) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(new Blob([text],{type:name.endsWith('.html')?'text/html':name.endsWith('.csv')?'text/csv':'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
el('save').onclick = ()=>download('moonl10n-report.json',JSON.stringify(report,null,2))
el('download').onclick = ()=>{
  const file=names[1].replace(/\.json$/i,'')
  download(file && file!=='粘贴内容'?file+'.checked.json':'moonl10n-target.json',docs[1])
}
for (const id of ['blank','broken','fixed','reviewDemo']) el(id).onclick = ()=>reset(id)
el('current').onclick = ()=>{selectPage(0);paintEditors();render()}
el('older').onclick = ()=>{selectPage(2);paintEditors();render()}
historyBox.onchange = ()=>{reviewEpoch++;selectPage(0);refresh()}
filters.forEach((b,i)=>b.onclick=()=>{filter=i;limit=chunk;render()})
el('search').oninput = ()=>{limit=chunk;render()}
el('more').onclick = ()=>{limit+=chunk;render()}
el('tableMode').onclick=()=>chooseView(true)
el('jsonMode').onclick=()=>chooseView(false)
el('entryCancel').onclick=()=>el('entryDialog').close()
bindProject()
bindQuality()
bindWorkspace()
bindRepairs()
bindReviews()
reset('broken')
showHome()
