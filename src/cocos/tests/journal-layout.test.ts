import assert from 'node:assert/strict';
import {test} from 'node:test';
import {alignedMapOffset,atlasFogMask,journalRowHeight,mapFieldSize,revealJournalRow} from '../assets/scripts/navigation/common/MapLayout';

test('map fields cover landscape and narrow viewports without stretching terrain or pins',()=>{
 for(const [vw,vh] of [[560,251],[636,284],[280,310]]){
  for(const [width,height] of [[1536,1024],[96,160],[250,72]]){
   const field=mapFieldSize(vw,vh,width,height);
   assert.ok(field.width>=vw-1e-6&&field.height>=vh-1e-6);
   assert.ok(Math.abs(field.width-vw)<1e-6||Math.abs(field.height-vh)<1e-6);
   assert.equal(field.width,width*field.scale);
   assert.equal(field.height,height*field.scale);
  }
 }
});

test('journal lists show whole rows on phones and stay compact on larger screens',()=>{
 for(const unit of [1,720/390,720/440,3]){
  for(const [height,rows] of [[150,5],[196,6],[250,8],[290,9],[348,11]]){
   const h=journalRowHeight(height*unit,unit);
   assert.ok(h>=30*unit-1e-6&&h<=36*unit);
   assert.ok(Math.abs(rows*h-height*unit)<1e-6);
  }
 }
});

test('selecting a row scrolls only as far as the nearest clipped edge',()=>{
 assert.equal(revealJournalRow(0,7*32,32,8*32),0);
 assert.equal(revealJournalRow(0,8*32,32,8*32),32);
 assert.equal(revealJournalRow(32,0,32,8*32),0);
 assert.equal(revealJournalRow(73,3*32,32,8*32),73);
 assert.equal(revealJournalRow(73,2*32,32,8*32),64);
});

test('waypoint scrolling settles on full rows, including after a status line resizes the rail',()=>{
 for(const height of [89,118,157,196,217.5]){
  const row=journalRowHeight(height,1),content=row*18;
  for(const offset of [-10,0,24,74,121.25,8.7*row,content]){
   const snapped=alignedMapOffset(offset,row,height,content);
   assert.ok(snapped>=0&&snapped+height<=content+1e-6);
   for(const edge of [snapped,snapped+height])assert.ok(Math.abs(edge/row-Math.round(edge/row))<1e-6);
   const target=12*row;
   const next=alignedMapOffset(revealJournalRow(offset,target,row,height),row,height,content);
   assert.ok(next<=target+1e-6&&next+height>=target+row-1e-6);
  }
  assert.equal(alignedMapOffset(80,row,height,row),0);
 }
});

test('atlas fog fades smoothly at the right edge and stays aligned across device scales',()=>{
 for(const world of [false,true]){
  const known=[{x:.65,y:.25}];
  const {width,height,pixels}=atlasFogMask(known,world,560,560/1.5,1);
  assert.deepEqual(pixels,atlasFogMask(known,world,1680,1120,3).pixels);
  const alpha=(x:number,y:number)=>pixels[4*(y*width+x)+3];
  const x=Math.floor(width*.65),y=Math.floor(height*.25);
  assert.ok(alpha(x,y)<alpha(x,height-y));
  assert.ok(alpha(width-1,y)>alpha(x,y)&&alpha(width-1,y)<180);
  for(let i=x+1;i<width;i++)assert.ok(Math.abs(alpha(i,y)-alpha(i-1,y))<10);
  assert.equal(atlasFogMask([],world,560,560/1.5,1).pixels[3],alpha(width-1,y));
 }
});
