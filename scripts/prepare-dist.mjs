import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'

copyFileSync('index.html', 'dist/index.html')

const htmlPath = 'dist/index.html'
let html = readFileSync(htmlPath, 'utf8')
html = html.replace(
  '<script type="module" src="/src/main.tsx"></script>',
  '<script type="module" src="./main.js"></script>',
)
html = html.replace(
  '</head>',
  '    <link rel="stylesheet" href="./main.css" />\n  </head>',
)
writeFileSync(htmlPath, html)
