// Use the same clearance and search as the Cocos actor. Leave rift
// crossings as explicit transfers instead of inventing a walkable bridge.
const fs=require('node:fs')
const path=require('node:path')
const base=path.resolve(__dirname,'../../../src/cocos/assets')
const {Navigation}=require(path.join(base,'scripts/navigation/runtime/Navigation.ts'))
const {expeditionArea}=require(path.join(base,'scripts/data/world/ExpeditionAreas.ts'))
for(const key of process.argv.slice(2)){
 const file=path.join(base,'resources/expedition',key,'plan.json')
 const plan=JSON.parse(fs.readFileSync(file,'utf8'))
 const area=expeditionArea(key,plan)
 const nav=new Navigation(area.width,area.depth,area.obstacles,true)
 const site=id=>area.objects.find(o=>o.id===id)
 plan.paths=plan.paths.map(([a,b,...bends])=>{
  if(plan.crossings?.some(([i,j])=>i===a&&j===b||i===b&&j===a))return [a,b]
  const points=[site(a),...bends.map(([x,z])=>({x,z})),site(b)]
  const out=[]
  for(let i=1;i<points.length;i++){
   const from=points[i-1],to=points[i]
   if(!nav.visible(from,to,.32)){
    const route=nav.path(from,to)
    if(route.length<2||route.some((p,j)=>j&&!nav.visible(route[j-1],p,.32)))throw Error(key+' '+a+' / '+b)
    out.push(...route.slice(1,-1).map(p=>[p.x,p.z]))
   }
   if(i<points.length-1)out.push([to.x,to.z])
  }
  return [a,b,...out]
 })
 fs.writeFileSync(file,JSON.stringify(plan)+'\n')
}
