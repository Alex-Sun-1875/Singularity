const fs = require('node:fs');
const path = require('node:path');
const dataLab = require('../data-lab/build.cjs');

async function embed(directory) {
  // The data-lab exporter verifies that this is a compiled HTML test build.
  await dataLab.embed(directory);
  const index = path.join(directory, 'index.html');
  const html = fs.readFileSync(index, 'utf8');
  if (!html.includes('</head>')) throw new Error('Missing Web preview head');

  const mobile = path.join(directory, 'mobile-preview');
  fs.mkdirSync(mobile, { recursive: true });
  for (const file of ['index.html', 'game.js']) {
    fs.copyFileSync(path.join(__dirname, 'mobile-preview', file), path.join(mobile, file));
  }
  if (!html.includes('id="sf-web-mobile-preview"')) {
    // Run before importing Cocos, which detects the device while loading.
    fs.writeFileSync(index, html.replace('</head>', '  <script id="sf-web-mobile-preview" src="./mobile-preview/game.js"></script>\n</head>'));
  }
}

module.exports = { embed };
if (require.main === module) {
  embed(process.argv[2]).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
