// Build both chapters into a fresh staging area. A failed build never replaces
// the previous dist. Existing dist folders are backed up rather than erased.
import { rename, lstat, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { project, dist, list, manifest } from './build-valley-site.mjs'

const output=fileURLToPath(new URL('../dist',import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
for (const name of ['index.html','outdoor-studio.html','credits.txt','trail/index.html','trail/credits.txt']) {
  if (!list.some(item=>item.file===name)) throw Error('Missing entry or attribution: '+name)
}
const snapshot=await readFile(new URL('../docs/sites-v2.manifest.json',import.meta.url))
if (sha(snapshot)!=='f8acc79006fb4b02d6303ce4a28c97490fac527c65623cf71334e524629bafa5') throw Error('The historical Sites manifest has changed')
const reference=new Map(JSON.parse(snapshot.toString()).map(e=>[e.file,e.sha256]))
for(const [file,digest] of reference) {
  if(/\.(jpg|webp|hdr|glb)$/.test(file) && list.find(item=>item.file===file)?.sha256!==digest){
    throw Error('Recheck the visual asset before releasing: '+file)
  }
}
const old=await lstat(output).catch(error=>{if(error.code!=='ENOENT')throw error})
const backup=join(project,'previous')
if (old) {
  if (!old.isDirectory() || old.isSymbolicLink()) throw Error('Not a normal dist directory')
  await rename(output,backup)
}
try { await rename(dist,output) } catch(error) {
  if (old) await rename(backup,output)
  throw error
}
await writeFile(new URL('../test-results/latest.manifest.json',import.meta.url),manifest)
console.log('Static site: dist/ | '+list.length+' files | manifest '+sha(manifest))
