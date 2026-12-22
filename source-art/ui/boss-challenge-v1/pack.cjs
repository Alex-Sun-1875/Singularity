// Keep the approved PNGs out of Cocos' resources tree. Only the runtime sheets are imported.
const fs = require('node:fs');
const path = require('node:path');
const {Resvg} = require('../../../src/cocos/node_modules/@resvg/resvg-js');

const ui = path.resolve(__dirname, '../../../src/cocos/assets/resources/ui');
function pack(name, target, side, cells = 1) {
  const source = fs.readFileSync(path.join(__dirname, 'originals', name + '.png'));
  const width = side * cells;
  if (source.readUInt32BE(16) !== cells * source.readUInt32BE(20)) throw Error('Unexpected layout: ' + name);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${side}">
    <image width="${width}" height="${side}" xlink:href="data:image/png;base64,${source.toString('base64')}"/>
  </svg>`;
  const output = path.join(ui, target);
  const png = new Resvg(svg).render().asPng();
  if (!fs.existsSync(output) || !png.equals(fs.readFileSync(output))) fs.writeFileSync(output, png);
}
for (const boss of ['nailos', 'mordran', 'gareth', 'hrag', 'sails', 'ash']) {
  pack(boss, 'boss-scenes/' + boss + '/scene.png', 640);
}
pack('badges', 'boss-challenge/badges.png', 192, 3);
