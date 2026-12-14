// 북마클릿 번들: npm run build:bookmarklet → public/bookmarklet.txt
import { build } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    lib: { entry: 'bookmarklet/main.ts', formats: ['iife'], name: 'maimaiStrength', fileName: () => 'bookmarklet.js' },
    outDir: 'dist-bookmarklet',
    emptyOutDir: true,
    minify: true,
  },
})
const code = await readFile('dist-bookmarklet/bookmarklet.js', 'utf8')
await writeFile('public/bookmarklet.txt', 'javascript:' + encodeURIComponent(code.trim()))
console.log(`bookmarklet: ${code.length} bytes`)
