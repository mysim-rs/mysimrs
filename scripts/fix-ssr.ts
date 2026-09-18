import fs from 'node:fs'
import path from 'node:path'

const HELPER_PREAMBLE = `
var __defProp = typeof Object !== "undefined" ? Object.defineProperty : undefined;
var __getOwnPropDesc = typeof Object !== "undefined" ? Object.getOwnPropertyDescriptor : undefined;
var __getOwnPropNames = typeof Object !== "undefined" ? Object.getOwnPropertyNames : undefined;
var __hasOwnProp = typeof Object !== "undefined" ? Object.prototype.hasOwnProperty : undefined;
var __exportAll = (all, no_symbols) => {
  let target = {};
  for (var name in all) __defProp(target, name, {
    get: all[name],
    enumerable: true
  });
  if (!no_symbols && typeof Symbol !== "undefined") __defProp(target, Symbol.toStringTag, { value: "Module" });
  return target;
};
var __copyProps = (to, from, except, desc) => {
  if ((from && typeof from === "object") || typeof from === "function") {
    for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
      key = keys[i];
      if (!__hasOwnProp.call(to, key) && key !== except) {
        __defProp(to, key, {
          get: ((k) => from[k]).bind(null, key),
          enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
        });
      }
    }
  }
  return to;
};
`

function fixSsrFile(filePath: string) {
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf-8')

    // 1. Convert subsequent var declarations to assignments so no redeclaration error occurs
    content = content.replace(/var __exportAll\s*=\s*/g, '__exportAll = ')
    content = content.replace(/var __copyProps\s*=\s*/g, '__copyProps = ')
    content = content.replace(/var __defProp\s*=\s*/g, '__defProp = ')
    content = content.replace(/var __getOwnPropDesc\s*=\s*/g, '__getOwnPropDesc = ')
    content = content.replace(/var __getOwnPropNames\s*=\s*/g, '__getOwnPropNames = ')
    content = content.replace(/var __hasOwnProp\s*=\s*/g, '__hasOwnProp = ')

    // 2. Inject preamble at the top
    if (!content.includes('__SIMRS_HOISTED_HELPERS__')) {
      content = `// __SIMRS_HOISTED_HELPERS__\n${HELPER_PREAMBLE}\n${content}`
      fs.writeFileSync(filePath, content, 'utf-8')
      console.log(`[fix-ssr] Injected hoisted helper preamble into ${filePath}`)
    } else {
      fs.writeFileSync(filePath, content, 'utf-8')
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
