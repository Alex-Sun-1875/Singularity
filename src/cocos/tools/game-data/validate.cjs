// Shared by Node and the Web sandbox. Keep filesystem and build dependencies out of this module.
const schema=require('./schema.json');
function assert(ok,message){if(!ok)throw Error(message);}
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

function validateField(value,type,label){
 if(type==='int'){
  assert(Number.isSafeInteger(value)&&value>=0&&value<=1e7,label+' 必须是 0～10000000 的整数');
 }else if(type==='probability'){
  assert(Number.isFinite(value)&&value>=0&&value<=1,label+' 必须是 0～1 的概率');
 }else if(Array.isArray(type)){
  assert(type.includes(value),label+' 仅允许 '+type.join('、'));
 }else{
  throw Error(label+' 未知字段类型 '+type);
 }
}

// Restore schema order so reordering JSON keys cannot change the generated file or editor columns.
function normalize(input){
 assert(record(input),'需要按表名组织的配表对象');
 for(const name of Object.keys(input))assert(Object.hasOwn(schema,name),'未登记的源表 '+name+'.json');
 return Object.fromEntries(Object.entries(schema).map(([name,fields])=>{
  assert(/^[a-z][a-z0-9_]*$/.test(name),'无效表名 '+name);
  const rows=input[name],file=name+'.json';
  assert(Object.hasOwn(input,name),'缺少源表 '+file);
  assert(Array.isArray(rows)&&rows.length>0,file+' 必须是非空数组');
  const values=rows.map((row,i)=>{
   const label=file+' 第 '+(i+1)+' 行';
   assert(record(row),label+' 必须是对象');
   for(const key of Object.keys(row))assert(Object.hasOwn(fields,key),label+' 未知字段 '+key);
   const result=Object.fromEntries(Object.entries(fields).map(([key,type])=>{
    assert(Object.hasOwn(row,key),label+' 缺少字段 '+key);
    validateField(row[key],type,label+' '+key);
    return [key,row[key]];
   }));
   assert(result.id===i+1,label+' 的 id 应为 '+(i+1));
   return result;
  });
  return [name,values];
 }));
}

function validate(input){
 const data=normalize(input);
 const {gem,shop,quality,chest,chapter,bounty,contract,synthesis,forge,rank}=data;
 const rising=(values,label)=>values.forEach((v,i)=>assert(!i||v>values[i-1],label+' 必须严格递增'));
 const d20=(values,label)=>{
  rising(values,label);
  assert(values[0]>0&&values.at(-1)===20,label+' 必须完整覆盖 D20');
 };
 assert(gem.length===5&&chest.length===5,'宝石和宝箱均需 5 个等级');
 assert(rank.length===chapter.length&&chapter.length===8,'强化阶数与章节均需 8 条记录');
 for(const key of ['level','socketLevel','chapter','tradeLevel'])rising(gem.map(r=>r[key]),'gem.'+key);
 assert(gem[0].level===1&&gem.at(-1).fee===0,'宝石应从 1 级开始，满级合成费为 0');
 for(const row of gem)assert(chapter[row.chapter-1],'gem 第 '+row.id+' 行引用的章节不存在');
 assert(shop.length===1&&shop[0].inputGems>=2&&shop[0].units===5,'合成至少消耗两颗，标准宝石固定为 5 单位');
 assert(gem.slice(0,-1).every(g=>g.fee>0)&&gem[0].drillCost===0,'合成费需大于零，首孔免费');
 assert(rank[0].endStep>0&&rank.at(-1).level===80,'强化阶数需覆盖 80 级');
 assert(contract.length===1,'悬赏规则只能有一条');
 assert(contract[0].dailyLimit>0&&contract[0].dailyLimit<=100&&contract[0].unlock>0&&contract[0].unlock<=80,'悬赏次数或等级超出范围');
 d20(synthesis.map(r=>r.high),'synthesis');
 assert(synthesis.length===3&&synthesis.every((r,i)=>r.levels===i)&&synthesis[1].high===19,'合成依次为失败、升一级、满点升两级，跳级仅限 20 点');
 assert(synthesis[0].cappedGems===0&&synthesis[1].cappedGems===1&&synthesis[2].cappedGems>=1,'合成触顶颗数须依次为 0、1、正整数');
 rising(bounty.map(r=>r.level),'bounty.level');
 assert(bounty[0].level===0,'悬赏点数的首个等级下界应为 0');
 for(const {id,one,two,three,four,five} of bounty){
  const faces=[one,two,three,four,five];
  assert(faces.indexOf(20)>0&&faces.slice(0,faces.indexOf(20)+1).every((v,i)=>i===0||v>=faces[i-1]),'悬赏档位不能倒序或断档');
  d20(faces.filter(Boolean),'bounty '+id);
 }
 for(const row of quality)assert(chest[row.tier-1],'quality 第 '+row.id+' 行引用的箱阶不存在');
 for(const row of chest){
  assert(gem[row.gemCap-1],'chest 第 '+row.id+' 行引用的宝石等级不存在');
  const bands=quality.filter(q=>q.tier===row.id);
  d20(bands.map(q=>q.high),'chest '+row.id);
  const grades=schema.quality.grade;
  for(const [i,q] of bands.entries()){
   const total=q.lowGems+q.midGems+q.highGems;
   assert(total<=12&&q.premium<=total,'quality 第 '+q.id+' 行宝石数量不正确');
   if(row.id===5){
    assert(q.premium>0&&q.divineGold>0&&q.lowGems===0,'神铸补偿档无效');
    assert((q.choice!=='补缺'&&q.choice!=='自选缺位'||q.grade==='神器')&&(q.choice!=='部位'||q.grade==='史诗'),'自选装备档位无效');
   }else{
    assert(!q.premium&&!q.divineGold&&q.choice==='无','仅神铸可设补偿与选择权');
    const prev=bands[i-1];
    if(prev)assert(grades.indexOf(q.grade)>=grades.indexOf(prev.grade)&&total>=prev.lowGems+prev.midGems+prev.highGems&&
     ['iron','runes','cores','guildIron','guildRunes','guildCores'].every(k=>q[k]>=prev[k]),'quality 第 '+q.id+' 行收益不能降低');
   }
  }
 }
 rising(rank.map(r=>r.level),'rank.level');
 rising(rank.map(r=>r.endStep),'rank.endStep');
 assert(rank.at(-1).endStep===forge.length,'强化末步骤与强化消耗表行数不符');
 return data;
}
module.exports=validate;
