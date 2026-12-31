// The walkthrough always uses the bundled examples, even after importing a
// private project. Read the two check results without modifying the editor.
function bindShowcase(){
  const [en,zh,oldEn,oldZh,fixed]=samples
  const check=text=>JSON.parse(engine.compare(en,text,oldEn,oldZh))
  const before=check(zh),after=check(fixed)
  const captions={
    stale:['译文仍是旧天数','核对后更新天数'],
    placeholder:['变量名与原文不一致','自动修正变量名'],
    missing:['缺少支付按钮文案','手动补译'],
    empty:['退出按钮文案为空','手动填写'],
    type:['原文是文本，译文却是布尔值','改为文本'],
    extra:['原文中没有此字段','确认后移除']
  }
  const order=['stale','placeholder','missing','empty','type','extra']
  const issues=before.issues.slice().sort((a,b)=>order.indexOf(a.code)-order.indexOf(b.code))
  const lookup=text=>{
    const ranges=indexValues(text)
    return path=>{
      const range=ranges.get(path)
      return range?String(JSON.parse(text.slice(...range))):null
    }
  }
  const source=lookup(en),original=lookup(zh),corrected=lookup(fixed)
  const rows=el('examples')
  function cell(value,label,caption){
    const block=node('div','exampleCell','')
    block.append(node('span','mobileLabel',label),node('strong','',value),node('small','',caption))
    return block
  }
  for(const {path,code,actual} of issues){
    const row=node('div','exampleGrid exampleRow','')
    const a=source(path),b=original(path),c=corrected(path)
    const [reason,method]=captions[code]||['需复核','请查看工作台']
    const left=cell(a??'无对应字段','英文原文',code==='stale'?'上版原文  '+actual:path)
    const mid=cell(b===null?'未添加':b||'空白','修复前',reason)
    const end=cell(c??'已移除','修复后',method)
    if(code==='stale')spanText(left.querySelector('strong'),actual,a,true)
    if(code==='stale'||code==='placeholder'){
      spanText(mid.querySelector('strong'),b,c,false)
      spanText(end.querySelector('strong'),b,c,true)
    }
    if(!b)mid.classList.add('absent')
    row.append(left,mid,end)
    rows.append(row)
  }
  const score=el('exampleScore')
  score.append('检查结果',node('b','',issues.length+' 个问题'),node('span','','→'),
    node('b','',after.issues.length?after.issues.length+' 个问题':'全部通过'))
  const toggle=el('expandExample')
  function expand(on){
    for(const [i,row] of [...rows.children].entries())row.hidden=!on&&i>=3
    toggle.setAttribute('aria-expanded',String(on))
    toggle.textContent=on?'收起':'展开其余 '+(issues.length-3)+' 项'
    toggle.hidden=issues.length<=3
  }
  expand(false)
  toggle.onclick=()=>expand(toggle.getAttribute('aria-expanded')!=='true')
  bindWalkthrough({zh,fixed,check,lookup,source,original,corrected})
  const work=document.querySelector('main')
  let savedScroll=0
  function switchPage(intro){
    if(intro&&!work.hidden)savedScroll=window.scrollY
    document.body.classList.toggle('showcase',intro)
    el('intro').hidden=!intro
    work.hidden=intro
    const hero=intro?el('story'):el('banner')
    hero.prepend(el('sky'))
    el('enterWork').textContent='返回工作台'
    el('enterWork').append(arrow)
    window.scrollTo(0,intro?0:savedScroll)
  }
  const arrow=el('enterWork').querySelector('svg')
  el('story').prepend(el('sky'))
  el('enterWork').onclick=()=>switchPage(false)
  el('backExample').onclick=()=>switchPage(true)
}
