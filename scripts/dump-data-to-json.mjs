import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const dataDir = join(here, '..', 'sources', 'data')
const outDir = join(dataDir, 'content')
mkdirSync(outDir, { recursive: true })

const modules = ['achievements', 'consoleLog', 'countries', 'lab', 'projects', 'social']

for (const name of modules) {
    const mod = await import(pathToFileURL(join(dataDir, `${name}.js`)).href)
    const json = JSON.stringify(mod.default, null, 2) + '\n'
    writeFileSync(join(outDir, `${name}.json`), json)
    console.log(`wrote ${name}.json (${json.length} bytes)`)
}
