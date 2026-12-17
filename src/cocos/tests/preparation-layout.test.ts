import assert from 'node:assert/strict';
import {test} from 'node:test';
import {allocationRailLayout,PREPARATION_DESIGN as D,PREPARATION_ICON_RECTS,PREPARATION_SKINS} from '../assets/scripts/shared/ui/PreparationTheme';

test('allocation tabs, crest and point counter stay visible in landscape safe areas',()=>{
 const hit=D.interaction.hitLogical,gap=D.interaction.gapLogical;
 for(const [width,height,side,bottom] of [[780,360,45,21],[844,390,56,21],[844,390,0,0],[932,430,56,21],[956,440,0,0]]){
  const unit=720/height,edge=D.compactSheet.edgeLogical;
  const scale=Math.min(width-2*side-2*edge,(height-bottom-2*edge)*D.compactSheet.maxAspect)*unit/D.canvas.width;
  const body=height-bottom-2*edge-D.navigationHeader.hitCenter-hit/2-gap-hit-2*gap;
  const rail=allocationRailLayout({scale,logicalPixel:unit,bodyHeight:body*unit,hit:hit*unit,gap:gap*unit,minFont:D.typography.minimumLogical*unit});
  const px=scale/unit;
  assert.ok(rail.contentH<=rail.viewH+1e-5,String(width));
  assert.ok(rail.viewH*px<=body+hit+gap);
  assert.ok(rail.middleH>=rail.hit);
  assert.ok(rail.crest+rail.jobH+rail.nameH<rail.middleH);
  assert.ok(rail.crest*px>=D.allocationRail.minCrestLogical);
  assert.ok(rail.crest*D.allocationRail.crestAspect/rail.width>=.30);
  assert.ok(Math.abs((rail.contentH-rail.middleH)*px-3*(hit+gap))<1e-5);
 }
});

test('allocation artwork uses the visible sword region and retains its size on very short screens',()=>{
 const [,y,w,h]=PREPARATION_ICON_RECTS[PREPARATION_SKINS['crest-sword'].asset];
 assert.equal(w/h,D.allocationRail.crestAspect);
 assert.ok(y+h<=109);
 const rail=allocationRailLayout({scale:1,logicalPixel:1,bodyHeight:135,hit:48,gap:8,minFont:11});
 assert.ok(rail.useFooter&&rail.contentH>rail.viewH);
 assert.ok(rail.crest>=D.allocationRail.minCrestLogical);
});
