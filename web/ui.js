const el=id=>document.getElementById(id)
const historyBox=el('history'), list=el('list'), filters=[...el('filters').children]
let imported, docs, names, offset=0, filter=0, report, dirty=false
function node(tag,cls,txt){
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=txt
  return n
}
function refresh(){
  const notice=el('historyNotice')
  const needHistory=imported.slice(0,2).some(Boolean) && !imported.slice(2).every(Boolean)
  notice.hidden=!needHistory
  notice.textContent=historyBox.checked
    ? '上一版本仍有示例数据。请在“上一版本”中替换两份文件后再复核。'
    : '已使用自定义文件。若要对照历史，请勾选“对照上一版本”并替换上一版的两份示例。'
  report=JSON.parse(historyBox.checked ? engine.compare(...docs) : engine.check(...docs.slice(0,2)))
  render()
}
function render(){
  list.replaceChildren()
  const r=report
  el('save').disabled=!!r.error
  el('filters').hidden=!!r.error
  if(r.error){
    const side={source:'当前原文',target:'当前译文',previousSource:'上版原文',previousTarget:'上版译文'}
    el('summary').textContent='无法检查'
    list.append(node('div','state fail',side[r.file]+'格式错误 · '+r.error))
    return
  }
  el('summary').textContent='检查结果'
  filters.forEach((b,i)=>{
    b.classList.toggle('active',filter===i)
    b.textContent=['全部','错误','提醒'][i]+'  '+[r.issues.length,r.errors,r.warnings][i]
  })
  const types={string:'字符串',number:'数字',boolean:'布尔值',array:'数组',object:'对象',null:'null'}
  for(const item of r.issues){
    const {code,path,expected:a,actual:b}=item
    const warning=['extra','stale'].includes(code)
    if(filter && filter!==(warning?2:1))continue
    const [label,desc]={
      placeholder:['占位符不符',[a&&'译文缺少 '+a,b&&'多出 '+b].filter(Boolean).join('，')],
      empty:['译文为空','请补充译文。原文为 “'+a+'”'],
      type:['类型不符','需要'+types[a]+'，当前为'+types[b]],
      extra:['多余字段','原文中没有这个字段，请确认是否仍在使用。'],
      missing:['缺少字段','请在译文中补充对应的'+types[a]+'。'],
      stale:['译文待复核','原文由 “'+b+'” 改为 “'+a+'”，译文未变。']
    }[code]
    const row=node('div','issue','')
    row.append(node('span','tag'+(warning?' warning':''),label),node('code','',path),node('span','detail',desc))
    list.append(row)
  }
  if(!list.children.length) list.append(node('div','state',r.issues.length?'本分类下没有问题。':'✓ 检查通过，未发现规则范围内的问题。'))
}
function selectPage(idx){
  offset=idx
  el('current').classList.toggle('active',!idx)
  el('older').classList.toggle('active',!!idx)
  el('older').hidden=!historyBox.checked
  for(const [i,key] of ['src','dst'].entries()){
    el(key).value=docs[idx+i]
    el(key+'Name').textContent=names[idx+i]
  }
}
function reset(fixed){
  if(dirty&&!confirm('载入示例将替换当前编辑内容。继续吗？'))return
  imported=[false,false,false,false]
  docs=samples.slice(0,4)
  names=['en.json','zh.json','en.old.json','zh.old.json']
  if(fixed){docs[1]=samples[4];names[1]='zh.fixed.json'}
  dirty=false
  historyBox.checked=true
  filter=0
  selectPage(0)
  refresh()
}
for(const [i,key] of ['src','dst'].entries()){
  el(key).oninput=()=>{dirty=true;if(offset)imported[offset+i]=true;docs[offset+i]=el(key).value;refresh()}
  el(key+'File').onchange=async e=>{
    const f=e.target.files[0],slot=offset+i
    if(!f)return
    e.target.value=''
    try{
      const txt=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
      // Do not automatically compare imported resources against sample history.
      imported[slot]=true
      if(slot<2 && !imported[2] && !imported[3]) historyBox.checked=false
      docs[slot]=txt
      names[slot]=f.name
      dirty=true
      selectPage(offset)
      refresh()
    }catch{alert('请检查文件是否为可读的 UTF-8 文本。')}
  }
}
el('save').onclick=()=>{
  const link=document.createElement('a')
  link.download='moonl10n-report.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
el('broken').onclick=()=>reset(false)
el('fixed').onclick=()=>reset(true)
el('current').onclick=()=>selectPage(0)
el('older').onclick=()=>selectPage(2)
historyBox.onchange=()=>{selectPage(0);refresh()}
filters.forEach((b,i)=>b.onclick=()=>{filter=i;render()})
reset(false)
