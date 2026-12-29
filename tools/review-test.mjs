import {spawnSync} from 'node:child_process'
import {mkdtempSync, readFileSync, writeFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const root='examples/review/'
const en=root+'en.json', zh=root+'zh.json', old=root+'en.old.json'
const decision=root+'decisions.json', history=['--previous',old,zh]
const record=JSON.parse(readFileSync(decision,'utf8')).records[0]
const scratch=mkdtempSync(join(tmpdir(),'moonl10n-review-'))
try {
  const changed=join(scratch,'changed.json'), bad=join(scratch,'bad.json')
  writeFileSync(changed, readFileSync(en,'utf8').replace('Sign in','Continue'))
  writeFileSync(bad,JSON.stringify({version:1,records:[record,record]}))
  for (const entry of ['cli.mjs','dist/cli.mjs']) {
    function run(status,...args) {
      const p=spawnSync(process.execPath,[entry,...args,'--strict','--json'],{encoding:'utf8'})
      assert.equal(p.status,status,p.stderr+p.stdout)
      return JSON.parse(p.stdout)
    }
    assert.equal(run(1,en,zh,...history).issues[0].code,'stale')
    assert.deepEqual(run(0,en,zh,...history,'--reviews',decision),{
      errors:0,warnings:0,issues:[],applied:[record],unused:[]
    })
    const expired=run(1,changed,zh,...history,'--reviews',decision)
    assert.deepEqual(expired.unused,[record])
    assert.equal(expired.issues[0].expected,'Continue')
    assert.equal(run(2,en,zh,...history,'--reviews',bad).file,'reviews')
    assert.equal(run(2,en,zh,...history,'--reviews',join(scratch,'absent')).file,'reviews')
    assert.ok(run(2,en,zh,'--reviews',decision).error)
    assert.ok(run(2,'--batch',en,zh,'--reviews',decision).error)
  }
  console.log('Review round-trip, invalidation and CLI exit codes passed')
} finally { rmSync(scratch,{recursive:true,force:true}) }

