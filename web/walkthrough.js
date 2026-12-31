// Replay the same immutable plan on two independent snapshots so that
// stepping backwards never requires undoing edits in a user's project.
function bindWalkthrough({zh,fixed,check,lookup,source,original,corrected}){
  const dialog=el('demoDialog'),frame=el('demoFrame')
  const steps=[...el('demoSteps').children]
  const pause=el('pauseDemo'),next=el('nextDemo'),prev=el('prevDemo')
  const seconds=4
  let current=0,frames=[],timer,deadline,remaining,playing=false

  function run(){
    const before=check(zh)
    const ranges=indexValues(zh)
    const candidates=before.issues.map(i=>({...i,range:ranges.get(i.path),
      source:source(i.path),target:original(i.path)}))
    const plan=repairPlan(candidates,zh)
    const safe=plan.filter(edit=>!edit.manual)
    const number=plan.find(edit=>edit.manual)
    // This confirmation belongs only to the published trial example.
    // A changed number or field must never inherit the example's approval.
    if(safe.length!==1||safe[0].path!=='/cart/items'||plan.length!==2||
      number?.path!=='/account/trial'||number.before!=='免费试用 7 天'||
      number.after!=='免费试用 30 天')throw Error('Example plan changed')
    const automatic=applyEdits(zh,safe),confirmed=applyEdits(zh,plan)
    const autoReport=check(automatic),confirmedReport=check(confirmed)
    const finalReport=check(fixed)
    const value=lookup(automatic),revised=lookup(confirmed)
    const left=confirmedReport.issues
    if(autoReport.issues.length!==before.issues.length-safe.length||
      left.length!==before.issues.length-plan.length||
      finalReport.issues.length||value(number.path)!==number.before||
      plan.some(e=>revised(e.path)!==e.after||corrected(e.path)!==e.after)||
      value(safe[0].path)!==safe[0].after)throw Error('Example verification failed')
    const trial=number.path,items=safe[0].path
    const changed=(a,b,newer)=>{
      const text=node('strong','','')
      spanText(text,a,b,newer)
      return text
    }
    const change=(path,target)=>[changed(original(path),target(path),false),
      changed(original(path),target(path),true)]
    const planned=path=>plan.find(e=>e.path===path).after
    const manual=left.map(i=>({
      missing:'补译',empty:'填写空白',type:'修正类型',extra:'删除多余项'
    })[i.code])
    return [
      {title:'发现 '+before.issues.length+' 个问题',
        note:'对比新旧版本后发现 '+before.errors+' 个错误、'+before.warnings+' 个提醒。先看试用天数和商品数量这两处。',
        labels:['英文原文','当前译文'],rows:[
          [changed(before.issues.find(i=>i.path===trial).actual,source(trial),true),changed(original(trial),planned(trial),false),'译文过期'],
          [source(items),changed(original(items),planned(items),false),'变量不符']]},
      {title:'生成 '+plan.length+' 条修复建议',
        note:'变量名可以按原文修正。试用天数影响用户权益，需先核对再改。',
        labels:['当前译文','修复建议'],rows:[
          [...change(trial,planned),'需确认'],[...change(items,planned),'可自动修复']]},
      {title:'变量名已自动修复',
        note:'将 total 改成了原文中的 count。试用天数尚未确认，仍保留 7 天。',
        labels:['修复前','修复后'],rows:[
          [original(trial),value(trial),'待确认'],[...change(items,value),'已修复']],
        counts:[before,autoReport]},
      {title:'试用期已更新',
        note:'示例已预先确认试用期为 30 天。检查自己的文件时，需要手动勾选数字修改。',
        labels:['修复前','修复后'],rows:[
          [...change(trial,revised),'已确认'],[...change(items,revised),'已修复']],
        counts:[autoReport,confirmedReport]},
      {title:'示例复查通过',
        note:'自动修复 1 项，确认后修复 1 项。其余 '+left.length+' 项使用预先准备的人工处理示例。',
        labels:['剩余问题','人工处理示例'],rows:left.map((issue,i)=>[
          issue.code==='extra'?original(issue.path):source(issue.path),
          corrected(issue.path)??'已移除',manual[i]]),
        counts:[before,finalReport]}
    ]
  }

  function render(){
    const f=frames[current],last=current===frames.length-1
    steps.forEach((s,i)=>{
      s.classList.toggle('completed',i<current||last)
      if(current===i)s.setAttribute('aria-current','step')
      else s.removeAttribute('aria-current')
    })
    dialog.style.setProperty('--step-time',seconds+'s')
    const heading=node('div','demoHeading','')
    heading.append(node('h3','',f.title))
    if(f.counts)heading.append(node('b','',f.counts[0].issues.length+' → '+f.counts[1].issues.length+' 个问题'))
    const table=node('div','demoData','')
    const labels=node('div','demoLabels','')
    for(const t of [...f.labels,'处理状态'])labels.append(node('span','',t))
    table.append(labels)
    for(const [a,b,status] of f.rows){
      const line=node('div','demoLine','')
      const cell=x=>typeof x==='string'?node('strong','',x):x
      const ok=last||status==='已确认'||status==='已修复'
      line.append(cell(a),cell(b),node('span',ok?'resolved':'',status))
      table.append(line)
    }
    frame.dataset.step=current
    frame.replaceChildren(heading,node('p','',f.note),table)
    prev.disabled=current===0
    next.textContent=last?'完成':'下一步'
    pause.textContent=last?'重新演示':playing?'暂停':'继续'
    dialog.scrollTop=0
    updatePosition()
  }

  function updatePosition(){
    const state=current===frames.length-1?'已完成':playing?'自动播放':'已暂停'
    el('demoPosition').textContent=state+' · '+(current+1)+' / '+frames.length
  }
  function schedule(){
    dialog.classList.toggle('running',playing)
    clearTimeout(timer)
    if(!playing)return
    deadline=performance.now()+remaining
    timer=setTimeout(()=>show(current+1,true),remaining)
  }
  function show(i,play){
    current=i
    playing=play&&i<frames.length-1
    remaining=seconds*1000
    render()
    schedule()
  }
  function stop(){
    playing=false
    dialog.classList.remove('running')
    clearTimeout(timer)
  }
  function hold(){
    if(!playing)return
    remaining=Math.max(0,deadline-performance.now())
    stop()
    pause.textContent='继续'
    updatePosition()
  }
  pause.onclick=()=>{
    if(current===frames.length-1)show(0,true)
    else if(playing)hold()
    else{
      playing=true
      pause.textContent='暂停'
      updatePosition()
      schedule()
    }
  }
  next.onclick=()=>current===frames.length-1?dialog.close():show(current+1,playing)
  prev.onclick=()=>show(current-1,false)
  el('exitDemo').onclick=()=>dialog.close()
  dialog.onclose=()=>{if(!dialog.open)stop()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hold()})
  el('playDemo').onclick=()=>{
    try{
      frames=run()
      show(0,true)
      dialog.showModal()
    }catch{
      stop()
      alert('内置示例未通过复查，演示已停止。请重新下载完整的离线文件。')
    }
  }
}
