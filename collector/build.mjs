// 지표 수집기 번들: npm run build:collector → public/collector.txt (북마클릿)
import { build } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  build: {
    lib: { entry: 'collector/main.ts', formats: ['iife'], name: 'maimaiStrengthCollector', fileName: () => 'collector.js' },
    outDir: 'dist-collector',
    emptyOutDir: true,
    minify: true,
  },
})
const code = await readFile('dist-collector/collector.js', 'utf8')
await writeFile('public/collector.txt', 'javascript:' + encodeURIComponent(code.trim()))
console.log(`collector: ${code.length} bytes`)
