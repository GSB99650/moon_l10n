// Only plan edits when requested. Ranges refer to the raw input (including
// CRLF), not textarea offsets. Never round-trip the entire JSON document.
let lastRepair = null
function clearRepair() {
  lastRepair = null
  el('repairNotice').textContent = ''
  el('undoRepair').hidden = true
}
function repairPlan(issues) {
  const source = indexValues(docs[0]), target = indexValues(docs[1])
  const edits = []
  for (const issue of issues) {
    const {path,code} = issue
    if (code!=='placeholder' && code!=='stale') continue
    const [start,end] = target.get(path)
    const before = JSON.parse(docs[1].slice(start,end))
    const src = JSON.parse(docs[0].slice(...source.get(path)))
    // A stale finding already guarantees both translations are identical.
    const after = code==='placeholder' ? engine.repair(src,before)
      : engine.number(src,before,issue.actual,before)
    if (after && after!==before) edits.push({path,src,start,end,before,after,manual:code==='stale'})
  }
  return edits.sort((a,b)=>a.start-b.start)
}
function setTranslation(text) {
  docs[1]=text
  dirty=true
  revisions[1]++
  reviewEpoch++
  filter=0
  el('search').value=''
  selectPage(0)
  refresh()
}
function previewRepairs() {
  if (!report || report.error) return
  const snapshot=report, original=docs[1], epoch=reviewEpoch
  const edits=repairPlan(report.issues)
  const box=el('repairList'), apply=el('applyRepair'), dialog=el('repairDialog')
  box.replaceChildren()
  el('repairError').textContent=''
  el('repairInfo').textContent=edits.length
    ? '检查全部字段，共 '+edits.length+' 项建议。数字变化请核对含义和单位后再勾选。'
    : '没有可自动修改的内容。缺失字段、空译文、类型错误和复杂参数需要手动处理。'
  const checked=()=>edits.filter(e=>e.check.checked)
  function update() {
    const count=checked().length
    apply.disabled=!count
    apply.textContent='应用修改（'+count+'）'
  }
  for (const edit of edits) {
    const row=node('label','repairItem','')
    const head=node('span','repairHead','')
    const check=document.createElement('input')
    check.type='checkbox'
    check.checked=!edit.manual
    check.onchange=update
    edit.check=check
    head.append(check,node('code','',edit.path),node('span',edit.manual?'manual':'auto',edit.manual?'数字 · 需确认':'变量名'))
    row.append(head,node('small','','原文　'+edit.src),node('span','removed','−  '+edit.before),node('span','added','+  '+edit.after))
    box.append(row)
  }
  update()
  apply.hidden=!edits.length
  el('cancelRepair').textContent=edits.length?'取消':'知道了'
  apply.onclick=()=>{
    const chosen=checked()
    if (!chosen.length) return
    if (snapshot!==report || epoch!==reviewEpoch || original!==docs[1]) {
      el('repairError').textContent='内容已更新，请关闭后重新预览。'
      apply.disabled=true
      return
    }
    const parts=[]
    let cursor=0
    for (const e of chosen) {
      parts.push(original.slice(cursor,e.start),JSON.stringify(e.after))
      cursor=e.end
    }
    parts.push(original.slice(cursor))
    const next=parts.join('')
    const verified=JSON.parse(engine.check(docs[0],next))
    const selected=new Set(chosen.map(e=>e.path))
    if (verified.error || verified.issues.some(i=>selected.has(i.path))) {
      el('repairError').textContent='复查未通过，已保留原译文。'
      return
    }
    dialog.close()
    setTranslation(next)
    lastRepair={original,next}
    el('repairNotice').textContent='已修改 '+chosen.length+' 项，剩余 '+report.errors+' 个错误、'+report.warnings+' 个提醒。'
    el('undoRepair').hidden=false
  }
  dialog.showModal()
  box.scrollTop=0
}
function bindRepairs() {
  el('repair').onclick=previewRepairs
  el('cancelRepair').onclick=()=>el('repairDialog').close()
  el('undoRepair').onclick=()=>{
    if (!lastRepair || docs[1]!==lastRepair.next || imports[1]) return
    setTranslation(lastRepair.original)
    clearRepair()
    el('repairNotice').textContent='已撤销上次修改。'
  }
}
