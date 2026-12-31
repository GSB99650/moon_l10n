// Batch import is transactional. Any error leaves the current project intact.
function bindProject(){
  drawIcons()
  bindSourcePreview()
  el('homeMode').onclick=showHome
  el('tasksFile').onclick=()=>{
    if(!home||overviewData().error)return
    download('moonl10n-tasks.csv','\ufeff'+engine.export(fullManifest(),'task_csv'))
  }
  el('localePicker').onchange=e=>switchLanguage(Number(e.target.value))
  el('guide').onclick=()=>el('guideDialog').showModal()
  el('closeGuide').onclick=()=>el('guideDialog').close()
  el('tryDemo').onclick=()=>{
    el('guideDialog').close()
    if(reset('broken'))showHome()
  }
  const dialog=el('batchDialog'),message=el('batchStatus'),run=el('runBatch')
  let queue=[],source='',generation=0
  const previous=n=>/\.old\.json$/i.test(n)
  const base=n=>n.replace(/\.old\.json$/i,'.json').toLowerCase()
  function draw(){
    const rows=el('fileQueue')
    rows.replaceChildren()
    const current=queue.filter(f=>!previous(f.name))
    if(!current.some(f=>f.name===source))source=(current.find(f=>/^en\.json$/i.test(f.name))||current[0])?.name||''
    for(const f of queue){
      const old=previous(f.name),label=node('label','fileItem','')
      const radio=document.createElement('input')
      radio.type='radio';radio.name='original'
      if(old)label.classList.add('historical')
      radio.disabled=old;radio.checked=f.name===source
      radio.onchange=()=>{source=f.name;draw()}
      label.append(radio,node('span','',f.name),node('b','',old?'历史版本':radio.checked?'原文':'译文'))
      const remove=node('button','close','×')
      remove.setAttribute('aria-label','移除 '+f.name)
      remove.onclick=e=>{e.preventDefault();queue=queue.filter(v=>v!==f);draw()}
      label.append(remove)
      rows.append(label)
    }
    const stale=queue.filter(f=>previous(f.name))
    const orphan=stale.find(f=>!current.some(x=>base(x.name)===base(f.name)))
    const missing=stale.length&&!stale.some(f=>base(f.name)===base(source))
    run.disabled=current.length<2||!!orphan||!!missing
    message.textContent=orphan?orphan.name+' 缺少对应的当前文件':missing?'请同时添加原文的 .old.json 历史文件':
      current.length<2?(queue.length?'还需添加当前原文或译文。':''):'勾选原文，其余 '+(current.length-1)+' 份当前文件将作为译文。'
    message.className=run.disabled?'fail':''
  }
  function open(){
    generation++
    queue=[];source=''
    draw()
    dialog.showModal()
  }
  function add(files){
    if(!files.length)return
    if(el('bundleInput').disabled)return
    const next=[...queue,...files]
    if(next.some(f=>!f.name.toLowerCase().endsWith('.json')||localeOf(f.name).length>64)){
      message.textContent='请使用文件名不超过 64 个字符的 JSON 文件。';return
    }
    if(new Set(next.map(f=>f.name.toLowerCase())).size!==next.length){
      message.textContent='存在同名文件，请先重命名或移除。';return
    }
    if(next.length>66||next.filter(f=>!previous(f.name)).length>33||next.reduce((n,f)=>n+f.size,0)>32*1024*1024){
      message.textContent='每批最多 32 份译文，文件合计不超过 32 MiB。';return
    }
    queue=next;draw()
  }
  el('importFiles').onclick=el('addFiles').onclick=open
  el('cancelFiles').onclick=()=>dialog.close()
  el('clearQueue').onclick=()=>{queue=[];draw()}
  el('bundleInput').onchange=e=>{add([...e.target.files]);e.target.value=''}
  function reading(value){
    for(const field of dialog.querySelectorAll('input,#clearQueue,.fileItem button'))field.disabled=value||field.matches('.historical input')
  }
  dialog.onclose=()=>{generation++;queue=[];el('fileQueue').replaceChildren();reading(false)}
  // Never let an accidental file drop navigate away from an unsaved draft.
  document.addEventListener('dragover',e=>{
    if(e.dataTransfer.types.includes('Files'))e.preventDefault()
  })
  document.addEventListener('drop',e=>{
    if(e.defaultPrevented||!e.dataTransfer.types.includes('Files'))return
    e.preventDefault()
    if(document.querySelector('dialog[open]'))return
    if(!el('intro').hidden)el('enterWork').click()
    open()
    add([...e.dataTransfer.files])
  })
  for(const area of [el('banner'),el('dropPanel')]){
    area.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();area.classList.add('over')}}
    area.ondragleave=()=>area.classList.remove('over')
    area.ondrop=e=>{
      e.preventDefault()
      area.classList.remove('over')
      if(!dialog.open)open()
      add([...e.dataTransfer.files])
    }
  }
  run.onclick=async()=>{
    const epoch=reviewEpoch,snapshot=queue,original=source,id=++generation
    run.disabled=true
    reading(true)
    message.textContent='正在读取并检查…'
    const texts=new Map(),old=new Map()
    try{
      for(const file of snapshot){
        let text
        try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}
        catch{throw Error(file.name+' 不是可读取的 UTF-8 文件')}
        if(id!==generation)return
        const check=JSON.parse(engine.check('{}',text))
        if(check.error)throw Error(file.name+' 格式错误 · '+check.error)
        if(JSON.parse(text).format==='MoonL10n-work')throw Error('进度文件请用「打开进度」恢复。')
        if(previous(file.name))old.set(base(file.name),[text,file.name])
        else texts.set(file.name,text)
      }
      if(!dialog.open||id!==generation)return
      if(epoch!==reviewEpoch||snapshot!==queue||source!==original)throw Error('文件已改变，请重新开始检查。')
      const targets=[]
      for(const [name,text] of texts)if(name!==source)targets.push(languageFile(name,text,...(old.get(base(name))||[])))
      const [prior=null,oldName='']=old.get(base(source))||[]
      const current=[texts.get(source),targets[0].text,prior,targets[0].prior]
      const data=JSON.parse(engine.diff(fullManifest('auto',targets,current)))
      if(data.error)throw Error('无法分析这批文件，请检查文件名或拆分批次。'+data.error)
      if(!reset('blank'))return
      docs=current
      names=[original,targets[0].name,oldName,targets[0].oldName]
      languages=targets
      historyBox.checked=targets[0].history
      dirty=false;home=true
      selectPage(0);refresh()
      dialog.close()
    }catch(e){if(id===generation){message.textContent=e.message;message.className='fail'}}
    finally{if(id===generation&&queue===snapshot&&dialog.open){reading(false);run.disabled=false}}
  }
}
