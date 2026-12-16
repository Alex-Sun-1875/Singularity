export const BOSS_ASSET_ROOTS:Readonly<Record<string,string>>={
 "BEAST_SAILS": "chapters/chapter-03/bosses/broken-sails-mother",
 "BEAST_HRAG": "chapters/chapter-01/bosses/hrag",
 "BOSS_R1": "chapters/chapter-01/bosses/grey-captain",
 "ELITE_01": "chapters/chapter-01/bosses/pick-foreman",
 "BOSS_R2": "chapters/chapter-02/bosses/bridge-warden",
 "ELITE_02": "chapters/chapter-02/bosses/riftwind-hunter",
 "SIDE_C2_BRIDGE": "chapters/chapter-02/bosses/roadblock-warlord",
 "SIDE_C2_FORGE": "chapters/chapter-02/bosses/cargo-reclaimer",
 "SIDE_C2_ORDERS": "chapters/chapter-02/bosses/chainwell-warden",
 "BEAST_RIDGEBREAKER": "chapters/chapter-02/bosses/ridgebreaker",
 "ELITE_05": "chapters/chapter-02/bosses/furnace-colossus",
 "ELITE_06": "chapters/chapter-02/bosses/oath-sentinel",
 "BOSS_R3": "chapters/chapter-03/bosses/ash-tide-commander",
 "BOSS_GARETH": "chapters/chapter-03/bosses/sunken-harbor-knight",
 "BOSS_NAILOS": "chapters/chapter-03/bosses/tide-gargoyle",
 "ELITE_03": "chapters/chapter-03/bosses/salvage-king",
 "ELITE_07": "chapters/chapter-03/bosses/deepgate-keeper",
 "ELITE_08": "chapters/chapter-03/bosses/runic-custodian",
 "BOSS_R4": "chapters/chapter-04/bosses/black-crown-adrian",
 "ELITE_04": "chapters/chapter-04/bosses/ironthorn-jailer"
};

export const BOSS_NATIVE_MODELS:Readonly<Partial<Record<string,{prefab:string;scale:number;groundOffset:number;headHeight:number;joints:number}>>>={
 BEAST_HRAG:{prefab:BOSS_ASSET_ROOTS.BEAST_HRAG+'/appearance/hrag-base/hrag-base',scale:.71,groundOffset:.008,headHeight:2.69,joints:36},
};

export const BOSS_FLAT_ASSETS:Readonly<Record<string,string>>={
 "sails/whole-body": "chapters/chapter-03/bosses/broken-sails-mother/appearance",
 "hrag/whole-body": "chapters/chapter-01/bosses/hrag/appearance",
 "captain/grey-full": "chapters/chapter-01/bosses/grey-captain/appearance",
 "elite-01": "chapters/chapter-01/bosses/pick-foreman/appearance",
 "boss-r2": "chapters/chapter-02/bosses/bridge-warden/appearance",
 "elite-02": "chapters/chapter-02/bosses/riftwind-hunter/appearance",
 "captain/roadblock-full": "chapters/chapter-02/bosses/roadblock-warlord/appearance",
 "elite-05/reclaimer-full": "chapters/chapter-02/bosses/cargo-reclaimer/appearance",
 "chainwell/archer": "chapters/chapter-02/bosses/chainwell-warden/archer",
 "chainwell/mage": "chapters/chapter-02/bosses/chainwell-warden/mage",
 "elite-06/chainwell-full": "chapters/chapter-02/bosses/chainwell-warden/appearance",
 "ridgebreaker/ridge-full": "chapters/chapter-02/bosses/ridgebreaker/appearance",
 "elite-05": "chapters/chapter-02/bosses/furnace-colossus/appearance",
 "elite-06/oath-sentinel": "chapters/chapter-02/bosses/oath-sentinel/appearance",
 "boss-r3/ash-full": "chapters/chapter-03/bosses/ash-tide-commander/appearance",
 "gareth/whole-body": "chapters/chapter-03/bosses/sunken-harbor-knight/appearance",
 "nailos/whole-body": "chapters/chapter-03/bosses/tide-gargoyle/appearance",
 "elite-03": "chapters/chapter-03/bosses/salvage-king/appearance",
 "elite-07": "chapters/chapter-03/bosses/deepgate-keeper/appearance",
 "elite-08": "chapters/chapter-03/bosses/runic-custodian/appearance",
 "boss-r4/crown-full": "chapters/chapter-04/bosses/black-crown-adrian/appearance",
 "elite-04": "chapters/chapter-04/bosses/ironthorn-jailer/appearance"
};

export const BOSS_PORTRAITS:Readonly<Record<string,string>>={
 "BOSS_R1": "chapters/chapter-01/bosses/grey-captain/portrait",
 "ELITE_01": "chapters/chapter-01/bosses/pick-foreman/portrait",
 "BOSS_R2": "chapters/chapter-02/bosses/bridge-warden/portrait",
 "ELITE_02": "chapters/chapter-02/bosses/riftwind-hunter/portrait",
 "SIDE_C2_ORDERS": "chapters/chapter-02/bosses/chainwell-warden/portrait",
 "BEAST_RIDGEBREAKER": "chapters/chapter-02/bosses/ridgebreaker/portrait",
 "ELITE_06": "chapters/chapter-02/bosses/oath-sentinel/portrait"
};
