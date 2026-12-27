// Only called for text already accepted by the MoonBit parser. Walk tokens
// without reserializing values: preserve escapes, indentation and big numbers.
// Offsets use UTF-16, just like HTMLTextAreaElement.setSelectionRange().
function indexValues(text) {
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
    if (first === '{') {
      let key = take()
      while (key !== '}') {
        const escaped = JSON.parse(key).replaceAll('~','~0').replaceAll('/','~1')
        take() // colon
        visit(path + '/' + escaped, take())
        if (take() === '}') break
        key = take()
      }
    } else if (first === '[') {
      let next = take(), i = 0
      while (next !== ']') {
        visit(path + '/' + i++, next)
        if (take() === ']') break
        next = take()
      }
    }
    positions.set(path, [start, pos])
  }
  visit('', take())
  return positions
}
