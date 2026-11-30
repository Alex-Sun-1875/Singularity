export const MAIN_STORY_BOSSES={
 hrag:{id:'BEAST_HRAG',area:'S07',spawn:'s07-hrag',level:6,chapter:1,final:false},
 mordran:{id:'BOSS_R1',area:'S10',spawn:'s10-captain',level:10,chapter:1,final:true},
 gareth:{id:'BOSS_GARETH',area:'H18',spawn:'campaign-H18-BOSS_GARETH-1',level:17,chapter:2,final:false},
 nailos:{id:'BOSS_NAILOS',area:'H19',spawn:'campaign-H19-BOSS_NAILOS-1',level:20,chapter:2,final:true},
} as const;

export const mainStoryBoss=(id:string|undefined)=>Object.values(MAIN_STORY_BOSSES).find(boss=>boss.id===id);
export const mainStoryBossExperience=(boss:{area:string;spawn:string})=>`enemy:${boss.area}:${boss.spawn}`;

export const BRIDGE_WARDEN_ID='BOSS_R2';
