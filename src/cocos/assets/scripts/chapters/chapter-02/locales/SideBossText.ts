import {registerMessages} from '../../../shared/i18n/Localization';
const zh={
 'forge.name':'夺料机首','orders.name':'绞盘井三卫','orders.warrior':'赤锋·战士','orders.archer':'翎风·射手','orders.mage':'暮晶·法师','bridge.name':'截路督军',
 'forge.description':'失控矿机占住物料支架，用连续重击与缺口震环封锁车道。留意预警与重击后的空当。',
 'orders.description':'三名炉卫仍在执行过期的运输令。绕过赤锋的盾，先击倒翎风可停下箭雨，先击倒暮晶可破除封锁。三卫倒下后取回中继封签。',
 'bridge.description':'督军在前哨近侧勒索运料队。避开盾冲与横扫，从恢复空当夺回路障通行册。',
} as const;
const en:Record<keyof typeof zh,string>={
 'forge.name':'Cargo Reclaimer','orders.name':'Wardens of the Winch','orders.warrior':'Redcrest · Warrior','orders.archer':'Kestrel · Archer','orders.mage':'Dusk · Mage','bridge.name':'Roadblock Warlord',
 'forge.description':'A rogue mining machine has seized the material rack. Watch its heavy strikes and gapped shock ring, then punish its recovery.',
 'orders.description':'Three wardens still enforce an expired order. Flank Redcrest to silence Kestrel’s arrows or Dusk’s spells. Defeat all three to recover the relay seal.',
 'bridge.description':'The warlord extorts haulers beside the outpost. Evade shield charges and sweeps, then recover the roadblock ledger during its recovery.',
};
export const sideBossText=registerMessages('side-bosses',zh,en);
