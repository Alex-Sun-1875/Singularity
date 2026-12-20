// Preparation menus use Chinese independently of the story language.
export const welcomeText={
 gift:(gems:number,pets:number)=>`灵石宝箱 ×${gems} · 灵宠宝箱 ×${pets} 已到账\n背包 → 宝箱`,
 left:(n:number)=>`剩余 ${n} 个`,
 spiritRule:(tier:string)=>tier+'　每箱获得 1～5 片碎片。',
 spiritChoice:'同品阶随机一只，点数决定碎片数量。',
 result:'查看奖励',
 single:'开 1 个',ten:'开 10 个',back:'返回',again:'查看上次开箱',
 more:'再开 1 个',moreTen:'再开 10 个',pack:'返回背包',album:'灵兽宝鉴',
 chooseGem:'自选属性',choosePet:'自选灵兽',confirm:'确认选择',
 chooseHint:'点选后可更改，确认后自动入账',
 batchPick:(paid:number,left:number)=>paid?'已入账 '+paid+' 份 · 待自选 '+left+' 份':'待自选 '+left+' 份',
 select:'自选',selected:'已选',resume:'查看开箱结果',pending:'待自选',held:'待处理',
 chooseNext:'自选结果已保留，确认后可继续开箱',keep:'点数已锁定，退出后仍可继续',
 overflow:'宝石库存已满，超出部分可在宝石工坊补领。',
 failed:'操作未完成，宝箱和奖励已保留。请检查存储空间或宝石记录容量。'
};
