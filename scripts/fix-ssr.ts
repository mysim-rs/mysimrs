import fs from 'node:fs'
import path from 'node:path'

function fixSsrFile(filePath: string) {
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf-8')
    let modified = false

    if (content.includes('var __exportAll =')) {
      content = content.replace(
        /var __exportAll\s*=\s*\((.*?)\)\s*=>\s*\{/g,
        'function __exportAll($1) {',
      )
      modified = true
    }

    if (content.includes('var __copyProps =')) {
      content = content.replace(
        /var __copyProps\s*=\s*\((.*?)\)\s*=>\s*\{/g,
        'function __copyProps($1) {',
      )
      modified = true
    }

    if (modified) {
      fs.writeFileSync(filePath, content, 'utf-8')
      console.log(`[fix-ssr] Patched hoisted helper functions in ${filePath}`)
    }
  }
}

const possiblePaths = [
  path.join(process.cwd(), '.vercel/output/functions/__server.func/_ssr/ssr.mjs'),
  path.join(process.cwd(), '.vercel/output/functions/__server.func/index.mjs'),
  path.join(process.cwd(), '.output/server/chunks/_ssr/ssr.mjs'),
  path.join(process.cwd(), '.output/server/index.mjs'),
]

possiblePaths.forEach(fixSsrFile)
