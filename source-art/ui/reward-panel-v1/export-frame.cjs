// Cocos nine-slice atlas export from the approved mockup. Only the straight
// edges are resampled. Each 64 px corner stays at its original resolution.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../../../src/cocos/node_modules/playwright');
const dest = path.join(__dirname,'../../../src/cocos/assets/resources/ui/treasure-v2/double-gold-reward-v1.png');

async function exportFrame() {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(__dirname,'three-rewards.png')).href);
    const data = await page.evaluate(async () => {
      const design = document.querySelector('img');
      await design.decode();
      if (design.naturalWidth!==1847 || design.naturalHeight!==851) throw Error('Unexpected design size');
      const atlas = document.createElement('canvas'), cap = 64;
      const w = atlas.width = 384, h = atlas.height = 320;
      const ctx = atlas.getContext('2d');
      // Crop the metal silhouette and trace the end of each gilded leaf.
      // The scene, title, item slots and actions are supplied by the view.
      const rim = new Path2D();
      rim.roundRect(0,0,w,h,26);
      rim.roundRect(14,14,w-28,h-28,18);
      ctx.save();
      ctx.clip(rim,'evenodd');
      const spans = (from,to) => [[0,cap,0,cap],[cap,from-2*cap,cap,to-2*cap],[from-cap,cap,to-cap,cap]];
      for (const [x,sw,left,dw] of spans(864,w)) {
        for (const [y,sh,top,dh] of spans(734,h)) {
          if (x!==cap || y!==cap) ctx.drawImage(design,491+x,45+y,sw,sh,left,top,dw,dh);
        }
      }
      ctx.restore();
      const leaf = new Path2D('M10 11 H59 L56 14 Q46 13 43 19 Q40 18 38 16 C33 16 33 30 40 26 C41 31 35 32 30 28 Q24 24 20 30 Q27 29 24 35 Q21 36 20 34 Q19 38 24 39 Q24 42 20 43 Q15 46 14 55 L10 58 Z');
      for (const x of [0,1]) for (const y of [0,1]) {
        ctx.save();
        ctx.setTransform(x?-1:1,0,0,y?-1:1,x*w,y*h);
        ctx.clip(leaf);
        ctx.resetTransform();
        ctx.drawImage(design,491+x*(864-cap),45+y*(734-cap),cap,cap,x*(w-cap),y*(h-cap),cap,cap);
        ctx.restore();
      }
      return atlas.toDataURL().split(',')[1];
    });
    fs.writeFileSync(dest,Buffer.from(data,'base64'));
  } finally {
    await browser.close();
  }
}
exportFrame().catch(error=>{console.error(error);process.exitCode=1;});
