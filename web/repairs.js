// Only plan edits when requested. Ranges refer to the raw input (including
// CRLF), not textarea offsets. Never round-trip the entire JSON document.
const undoSteps=[], redoSteps=[]
function clearRepair() {
  undoSteps.length=redoSteps.length=0
  el('repairNotice').textContent=''
  el('undoRepair').hidden=el('redoRepair').hidden=true
}
function commitTranslation(next,title) {
  undoSteps.push(docs[1])
  redoSteps.length=0
  // Keep at most 20 previous versions, bounded for large catalogs.
  let used=0
  for (let i=undoSteps.length-1;i>=0;i--) {
    used+=undoSteps[i].length
    if (undoSteps.length-i>20 || (used>4000000 && i<undoSteps.length-1)) {
      undoSteps.splice(0,i+1)
      break
    }
  }
  setTranslation(next,title)
}
function repairPlan(issues) {
  const edits = []
  for (const issue of issues) {
    const {path,code} = issue
    if (code!=='placeholder' && code!=='stale') continue
    const {range:[start,end],target:before,source:src}=issue
    // A stale finding already guarantees both translations are identical.
    const after = code==='placeholder' ? engine.repair(src,before)
      : engine.number(src,before,issue.actual,before)
    if (after && after!==before) edits.push({path,src,start,end,before,after,manual:code==='stale'})
  }
  return edits.sort((a,b)=>a.start-b.start)
}
function setTranslation(text,title) {
  modified.add(1)
  docs[1]=text
  dirty=true
  revisions[1]++
  reviewEpoch++
  selectPage(0)
  refresh()
  el('undoRepair').hidden=!undoSteps.length
  el('redoRepair').hidden=!redoSteps.length
  el('repairNotice').textContent=title+'。请下载译文或保存进度。'
}
function previewRepairs() {
  if (!report || report.error) return
  const snapshot=report, original=docs[1], epoch=reviewEpoch
  const edits=repairPlan(visibleRows)
  const scope=filter || el('search').value.trim()?'当前筛选范围':'全部字段'
  const box=el('repairList'), apply=el('applyRepair'), dialog=el('repairDialog')
  box.replaceChildren()
  el('repairError').textContent=''
  el('repairInfo').textContent=edits.length
    ? scope+'，共 '+edits.length+' 项建议。数字变化请核对含义和单位后再勾选。'
    : scope+'没有可自动修改的内容。可在译文清单中逐条编辑或补译。'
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
    commitTranslation(next,'已修改 '+chosen.length+' 项')
  }
  dialog.showModal()
  box.scrollTop=0
}
function bindRepairs() {
  el('repair').onclick=previewRepairs
  el('cancelRepair').onclick=()=>el('repairDialog').close()
  function transfer(from,to,message) {
    if (!from.length || imports.some(Boolean)) return
    to.push(docs[1])
    setTranslation(from.pop(),message)
  }
  el('undoRepair').onclick=()=>transfer(undoSteps,redoSteps,'已撤销')
  el('redoRepair').onclick=()=>transfer(redoSteps,undoSteps,'已重做')
}
