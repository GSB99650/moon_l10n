// Walk only JSON accepted by MoonBit. Keep raw UTF-16 ranges to avoid
// reserializing untouched strings, large numbers, spaces and line breaks.
function indexValues(text, containers=null) {
  const positions = new Map()
  const token = /"(?:[^"\\]|\\.)*"|[{}\[\],:]|[^\s{}\[\],:"]+/gy
  let pos = 0
  function take() {
    while (pos < text.length && /\s/.test(text[pos])) pos++
    token.lastIndex = pos
    const match = token.exec(text)
    if (!match) throw Error('Missing JSON token')
    pos = token.lastIndex
    return match[0]
  }
  function visit(path, first) {
    const start = pos - first.length
    if (first === '{' || first === '[') {
      const object = first === '{', close = object ? '}' : ']'
      let next = take(), i = 0
      const children = containers ? [] : null
      while (next !== close) {
        const entry = pos - next.length
        const name = object ? JSON.parse(next).replaceAll('~','~0').replaceAll('/','~1') : i++
        const child = path + '/' + name
        if (object) take()
        visit(child, object ? take() : next)
        children?.push({path:child,start:entry,end:pos})
        if (take() === close) break
        next = take()
      }
      containers?.set(path,{object,children,start,end:pos})
    }
    positions.set(path, [start, pos])
  }
  visit('', take())
  return positions
}

function parentOf(path) { return path.slice(0,path.lastIndexOf('/')) }
function keyOf(path) { return path.slice(path.lastIndexOf('/')+1).replaceAll('~1','/').replaceAll('~0','~') }

// Only append a missing member or remove an explicit extra. Never create
// array gaps or renumber other elements. The caller rechecks the full text.
function changeMember(text, containers, path, encoded) {
  const parent = containers.get(parentOf(path))
  if (!parent) return null
  const {object,children,start,end}=parent
  const last=children.at(-1), key=keyOf(path)
  if (encoded===null) {
    const i=children.findIndex(m=>m.path===path)
    if (i<0 || (!object && children[i]!==last)) return null
    const left=i ? children[i-1].end : children[0].start
    const right=(!i && children.length>1) ? children[1].start : children[i].end
    return text.slice(0,left)+text.slice(right)
  }
  if (!object && key!==String(children.length)) return null
  const first=children[0]
  const lead=text.slice(start+1,first?.start??end-1)
  const multi=/[\r\n]/.test(lead)
  const newline=text.includes('\r\n')?'\r\n':text.includes('\n')?'\n':'\r'
  let gap=multi ? lead : (lead?' ':'')
  if (!first && multi) gap+='  '
  if (!first && !multi && text.includes(newline)) {
    const indent=text.slice(0,start).split(/\r\n?|\n/).pop().match(/^\s*/)[0]
    gap=newline+indent+(indent.includes('\t')?'\t':'  ')
    const value=(object?JSON.stringify(key)+': ':'')+encoded
    return text.slice(0,start+1)+gap+value+newline+indent+text.slice(end-1)
  }
  const point=last?.end??start+1
  const value=(object?JSON.stringify(key)+(multi||lead?': ':':'):'')+encoded
  return text.slice(0,point)+(last?',':'')+gap+value+text.slice(point)
}
