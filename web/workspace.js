// Progress is an explicit local download. Do not put translation text in
// localStorage or transmit it. Retain incomplete drafts, including invalid JSON.
function bindWorkspace() {
  let opening=0
  let savedEpoch=0
  window.addEventListener('beforeunload',event=>{
    if (dirty && savedEpoch!==reviewEpoch) {
      event.preventDefault()
      event.returnValue=true
    }
  })
  const status=el('workStatus')
  const message=text=>{status.hidden=false;status.textContent=text}
  const save=el('saveWork')
  save.onclick=()=>{
    if (!confirm('进度文件包含当前及历史原文、译文、文件名和复核理由。请妥善保管，交付译文请使用“下载当前译文”。')) return
    const state={format:'MoonL10n-work',version:1,docs,names,history:historyBox.checked,
      records,table:inTable,query:el('search').value,filter}
    state.home=home
    if(languages.length>1){
      state.version=2
      state.selected=selectedLanguage
      state.targets=languages.map(({name,text,oldName,prior,records,history},i)=>
        i===selectedLanguage?null:{name,text,oldName,prior,records,history})
    }
    const serialized=JSON.stringify(state)
    if(new Blob([serialized]).size>134217728){message('进度文件过大，请分批保存。');return}
    download('moonl10n-work.json',serialized)
    savedEpoch=reviewEpoch
    message('已请求下载进度文件。请确认下载完成，下次用“打开进度”打开它。')
  }
  el('openWork').onchange=async event=>{
    const file=event.target.files[0]
    event.target.value=''
    if (!file) return
    const id=++opening, epoch=reviewEpoch
    try {
      if(file.size>134217728)throw Error('Workspace too large')
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if (id!==opening) return
      const state=JSON.parse(text)
      const strings=(v,nullable=false)=>Array.isArray(v) && v.length===4 &&
        v.every(x=>typeof x==='string' || (nullable && x===null))
      if (state?.format!=='MoonL10n-work' || ![1,2].includes(state.version) ||
          !strings(state.docs,true) || !strings(state.names) ||
          typeof state.history!=='boolean' || typeof state.table!=='boolean' ||
          typeof state.query!=='string' || ![0,1,2].includes(state.filter) ||
          !Array.isArray(state.records)) throw Error('Invalid workspace')
      // Validate decisions independently of the drafts, which may be incomplete.
      const decisionText=JSON.stringify({version:1,records:state.records})
      if (JSON.parse(engine.review('{}','{}','{}','{}',decisionText)).error) throw Error('Invalid decisions')
      let group=[]
      if(state.version===2){
        if(!Array.isArray(state.targets)||state.targets.length<2||state.targets.length>32||
          !Number.isInteger(state.selected)||state.targets[state.selected]!==null)throw Error()
        group=state.targets.map((t,i)=>{
          if(i===state.selected)return languageFile(state.names[1],state.docs[1])
          if(typeof t?.name!=='string'||typeof t.oldName!=='string'||typeof t.history!=='boolean'||
            ![t.text,t.prior].every(x=>x===null||typeof x==='string')||!Array.isArray(t.records)||
            JSON.parse(engine.review('{}','{}','{}','{}',JSON.stringify({version:1,records:t.records}))).error)throw Error()
          return {...languageFile(t.name,t.text,t.prior,t.oldName),records:t.records,history:t.history,modified:true}
        })
      }
      if (epoch!==reviewEpoch || imports.some(x=>x==='reading') || document.querySelector('dialog[open]')) {
        message('读取期间内容有变化，请重新打开进度文件。')
        return
      }
      if (!reset('blank')) return
      languages=group
      selectedLanguage=group.length?state.selected:0
      home=state.home===true&&!state.table
      docs=state.docs
      names=state.names
      savedEpoch=reviewEpoch
      records=state.records
      historyBox.checked=state.history
      inTable=state.table
      filter=state.filter
      el('search').value=state.query
      selectPage(0)
      refresh()
      message('已从进度文件恢复，检查结果已重新计算。')
    } catch {
      if (id===opening) message('无法恢复，请选用“保存进度”下载的文件。')
    }
  }
}
