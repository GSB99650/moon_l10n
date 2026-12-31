// Current catalogs only. Never parse whole documents to JS objects.
let inTable=false, catalogView=null, visibleRows=[]
function catalogRows() {
  if (catalogView) return catalogView
  const parents=new Map()
  const src=indexValues(docs[0]), dst=indexValues(docs[1],parents)
  const problems=new Map(report.issues.map(issue=>[issue.path,issue]))
  const rows=[]
  // An object key "0" can share a pointer with an array index. Never show
  // descendants as passing when the parent containers are incompatible.
  const conflicts=new Set(report.issues.filter(i=>i.code==='type').map(i=>i.path))
  function hasConflict(path) {
    if (!conflicts.size) return false
    for (let key=parentOf(path);key;key=parentOf(key)) if (conflicts.has(key)) return true
    return false
  }
  const read=(i,range)=>{
    if (!range) return null
    const raw=docs[i].slice(...range)
    if (raw[0]==='{') return '对象'
    if (raw[0]==='[') return '数组'
    return raw[0]==='"'?JSON.parse(raw):raw
  }
  const make=(issue)=>{
    const path=issue.path, a=src.get(path), b=dst.get(path)
    const container=parents.get(parentOf(path))
    const sourceString=a && docs[0][a[0]]==='"'
    const scalar=b && !parents.has(path)
    const tail=container && (container.object || (b
      ? container.children.at(-1)?.path===path
      : String(container.children.length)===keyOf(path)))
    const remove=issue.code==='extra'
    const editable=remove ? scalar && tail : sourceString && (b?scalar:tail)
    return {...issue,source:read(0,a),target:read(1,b),range:b,editable,remove}
  }
  for (const [path,range] of src) {
    const issue=problems.get(path)
    if (issue) rows.push(make(issue))
    else if (docs[0][range[0]]==='"' && dst.has(path) && docs[1][dst.get(path)[0]]==='"' && !hasConflict(path)) {
      rows.push(make({path,code:'ok'}))
    }
  }
  for (const issue of report.issues) if (issue.code==='extra') rows.push(make(issue))
  const byPath=new Map(rows.map(r=>[r.path,r]))
  catalogView={parents,rows,issues:report.issues.map(i=>byPath.get(i.path))}
  return catalogView
}

function matchesRow(entry,query) {
  const warn=['extra','stale'].includes(entry.code)
  if (filter && (entry.code==='ok' || filter!==(warn?2:1))) return false
  return !query || [entry.path,entry.source,entry.target,entry.expected,entry.actual]
    .some(s=>s?.toLowerCase().includes(query))
}

function rowAction(entry) {
  const button=node('button','editEntry',entry.remove?'移除':entry.code==='missing'?'补译':'编辑')
  button.setAttribute('aria-label',button.textContent+' '+entry.path)
  button.onclick=()=>openEntry(entry)
  return button
}

function reviewButton(entry) {
  const review=node('button','openReview','复核')
  review.setAttribute('aria-label','复核 '+entry.path)
  review.onclick=()=>beginReview(entry)
  return review
}

function drawTranslation(entry) {
  const row=node('div','translation','')
  const ok=entry.code==='ok',warn=['extra','stale'].includes(entry.code)
  const key=node('div','entryKey','')
  const [title,description]=ok?['通过','']:describe(entry)
  key.append(node('span','tag '+(ok?'pass':warn?'warning':''),title),node('code','',entry.path))
  const left=node('div','entryValue',entry.source??'原文中没有此字段')
  const right=node('div','entryValue',entry.target==null?'尚未添加':entry.target || '空译文')
  if (!entry.target) right.classList.add('faint')
  const buttons=node('div','entryActions','')
  if (entry.editable) buttons.append(rowAction(entry))
  else {
    const raw=node('button','editEntry','查看 JSON')
    raw.onclick=()=>{chooseView(false);locate(entry)}
    buttons.append(raw)
  }
  if (entry.code==='stale') buttons.append(reviewButton(entry))
  row.append(key,left,right,buttons)
  if (description) row.append(node('div','entryHint',description))
  return row
}

function chooseView(on) {
  home=false
  inTable=on
  if (on && offset) selectPage(0)
  limit=chunk
  render()
  if (!on) paintEditors()
}

function openEntry(entry) {
  const snapshot=report, original=docs[1], epoch=reviewEpoch
  const modal=el('entryDialog'), field=el('entryText'), error=el('entryError')
  const {path,remove}=entry
  const pending=r=>r.path!==path && r.editable && !r.remove && r.code!=='ok'
  const at=visibleRows.indexOf(entry)
  const following=visibleRows.slice(at+1).find(pending) || visibleRows.find(pending)
  el('entryTitle').textContent=remove?'移除多余字段':entry.code==='missing'?'补充译文':'编辑译文'
  el('entryPath').textContent=path
  el('beforeText').hidden=entry.code!=='stale'
  if(entry.code==='stale'){
    const prior=node('div','','')
    spanText(prior,entry.actual,entry.expected,false)
    el('beforeText').replaceChildren('上版原文',prior)
  }
  el('entrySource').textContent=remove?entry.target:entry.source
  el('entryLabel').textContent=remove?'将要移除的内容':'原文'
  el('entryNote').textContent=remove?'请先确认产品已不再使用这个字段。移除只影响当前译文副本。':
    entry.code==='type'?'当前值为 '+entry.target+'，保存后会替换为字符串。':
    entry.code==='ok'?'保存后会重新检查占位符和空译文。':describe(entry)[1]
  el('entryInput').hidden=remove
  field.value=entry.code==='type'?'':entry.target??''
  el('entryNext').hidden=remove || !following
  el('entrySave').textContent=remove?'确认移除':'保存译文'
  el('entrySave').classList.toggle('danger',remove)
  error.textContent=''
  field.oninput=()=>{error.textContent=''}
  const reuse=el('reuse')
  reuse.hidden=true
  if (entry.code==='missing' || entry.code==='empty') {
    const matches=catalogRows().rows.filter(r=>r.code==='ok' && r.source===entry.source)
    const suggestion=engine.reuse(entry.source,matches.map(r=>r.target))
    if (suggestion) {
      reuse.hidden=false
      el('reusePath').textContent='同文案参考 · '+matches[0].path
      el('reuseValue').textContent=suggestion
      el('useTranslation').onclick=()=>{
        field.value=suggestion
        field.focus()
        error.textContent=''
      }
    }
  }
  function save(advance) {
    if (snapshot!==report || epoch!==reviewEpoch || docs[1]!==original) {
      error.textContent='文件已变化，请重新打开这一项。'
      return
    }
    const encoded=JSON.stringify(field.value)
    const next=remove || !entry.range
      ? changeMember(original,catalogRows().parents,path,remove?null:encoded)
      : original.slice(0,entry.range[0])+encoded+original.slice(entry.range[1])
    if (next===null) { error.textContent='请先处理前面的数组元素。';return }
    const verified=JSON.parse(engine.check(docs[0],next))
    const remaining=verified.issues?.find(i=>i.path===path)
    if (verified.error || remaining) {
      error.textContent=remaining?describe(remaining)[1]:'复查失败，未修改原译文。'
      field.focus()
      return
    }
    if (next===original || (!remove && entry.code!=='type' && field.value===entry.target)) {
      error.textContent='译文没有变化。若确认沿用旧译文，请关闭后选择复核。'
      return
    }
    modal.close()
    commitTranslation(next,remove?'已移除 '+path:'已保存 '+path)
    if (advance && following) {
      const nextEntry=visibleRows.find(r=>r.path===following.path && r.editable)
      if (nextEntry) openEntry(nextEntry)
    }
  }
  el('entrySave').onclick=()=>save(false)
  el('entryNext').onclick=()=>save(true)
  field.onkeydown=e=>{
    if ((e.ctrlKey||e.metaKey) && e.key==='Enter' && !e.isComposing) {
      e.preventDefault()
      save(false)
    }
  }
  modal.showModal()
  if (!remove) field.focus()
}
