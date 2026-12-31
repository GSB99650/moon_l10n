// State stays in memory. MoonBit validates both manual and imported records;
// the UI never removes a warning on its own.
let records = [], reviewEpoch = 0
const reviewDialog = document.getElementById('reviewDialog')

function resetReviews() {
  reviewEpoch++
  records = []
  el('reviewMessage').textContent = ''
  el('decisions').open = false
  reviewDialog.close()
}

function renderReviews(r) {
  const active = historyBox.checked && !!r && !r.error
  el('reviewBar').hidden = !active
  el('decisions').hidden = !active || !records.length
  el('exportReviews').disabled = !records.length
  const entries = el('decisionList')
  entries.replaceChildren()
  if (!active) return
  const applied = r.applied || [], unused = r.unused || []
  const pending = r.issues.filter(i=>i.code === 'stale').length
  el('reviewCounts').textContent = '译文复核  ·  '+pending+' 待复核  /  '+applied.length+' 已确认  /  '+unused.length+' 未匹配'
  for (const [i,d] of [...applied,...unused].entries()) {
    const row = node('div','decision','')
    const matched = i < applied.length
    const undo = node('button','',matched ? '撤销确认' : '移除记录')
    undo.onclick = ()=>{
      records = records.filter(x=>x.path!==d.path)
      dirty = true
      reviewEpoch++
      el('reviewMessage').textContent = ''
      refresh()
    }
    row.append(node('span',matched?'matched':'unmatched',matched?'已确认':'未匹配'),
      node('code','',d.path),node('span','detail',d.reason),undo)
    entries.append(row)
  }
}

function beginReview(item) {
  // The path comes from MoonBit. Decode only the exact selected JSON string.
  const normalized = docs[1].replace(/\r\n?/g,'\n')
  positions[1] ??= indexValues(normalized)
  const [start,end] = positions[1].get(item.path)
  const translation = JSON.parse(normalized.slice(start,end))
  el('reviewPath').textContent = item.path
  el('before').textContent = item.actual
  el('after').textContent = item.expected
  el('translation').textContent = translation
  el('reason').value = ''
  el('dialogError').textContent = ''
  el('confirmReview').textContent = records.some(d=>d.path===item.path) ? '替换该路径的旧记录' : '确认保留译文'
  const epoch = reviewEpoch
  el('reviewForm').onsubmit = e=>{
    e.preventDefault()
    if (epoch!==reviewEpoch) { reviewDialog.close(); return }
    const d = {path:item.path,before:item.actual,after:item.expected,translation,reason:el('reason').value.trim()}
    const next = [...records.filter(x=>x.path!==d.path),d]
    const result = JSON.parse(engine.review(...docs,JSON.stringify({version:1,records:next})))
    if (result.error || !result.applied.some(x=>x.path===d.path)) {
      el('dialogError').textContent = '请填写有效的复核理由，并检查原文和译文是否仍然匹配。'
      return
    }
    records = next
    dirty = true
    reviewEpoch++
    el('reviewMessage').textContent = ''
    el('decisions').open = true
    reviewDialog.close()
    refresh()
  }
  reviewDialog.showModal()
  el('reason').focus()
}

function bindReviews() {
  el('reason').oninput = ()=>{el('dialogError').textContent = ''}
  el('cancelReview').onclick = ()=>reviewDialog.close()
  el('exportReviews').onclick = ()=>download('moonl10n-reviews.json',JSON.stringify({version:1,records},null,2))
  el('importReviews').onchange = async e=>{
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    const epoch = ++reviewEpoch
    const msg = el('reviewMessage')
    msg.textContent = ''
    try {
      if(f.size>33554432)throw Error('Review file too large')
      const text = new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
      if (epoch!==reviewEpoch || !historyBox.checked || !report || report.error) return
      const checked = JSON.parse(engine.review(...docs,text))
      if (checked.error) {
        msg.textContent = '未导入，现有记录已保留。'+checked.error
        return
      }
      if (records.length && !confirm('导入会替换现有复核记录，是否继续？')) return
      records = JSON.parse(text).records
      dirty = true
      el('decisions').open = true
      refresh()
    } catch {
      if (epoch===reviewEpoch) msg.textContent = '无法读取复核文件，请选择 UTF-8 JSON。'
    }
  }
}
