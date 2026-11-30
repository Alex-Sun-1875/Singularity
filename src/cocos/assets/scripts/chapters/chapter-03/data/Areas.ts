import type {AreaDef} from '../../../core/Contracts';
import {area,building,evidence,object,obstacle,p} from '../../../world/data/AreaDefinitions';

export const BELL_VAULT_AREAS:Record<string,AreaDef>={
  'U2-01': area('U2-01','沉钟地宫·西北前厅','干阶、泵管与深闸构成一个能原路返回的勘探前厅。','underground','cave',120,108,p(93,12),[
    building('西北检修侧室','workshop',-27,25,22,16,6),building('深闸石框','gate',28,25,22,18,10),
    building('旧探勘休息室','house',28,-25,20,14,5),
  ],[
    evidence('u201-dry','来自泵院的稳定干阶',-14,-22,'干阶通回古渠泵院，前厅内没有水下操作或一次性跳落；随时可以沿原路回到地表。'),
    evidence('u201-gate-map','深闸内侧控制示意',-27,14,'控制位明确画在U2-03一侧，要从河湾旧堂等合法道路进入深部再开；前厅不直通终堡。'),
    object('u201-deep-gate','从U2-03内部才能开启的深闸','boundary',28,13,'隔着闸门能看见退水石渠，当前未制作水道长厅与闸室；没有可用的传送连接，也不会发后期主奖。'),
    evidence('u201-pipe','冷水管上的旧检修符号',28,-14,'符号与泵院检修图一致，冷水阴影仍保留青灰；地下暖灯不会把整片水道染成黄色。'),
  ],[],[obstacle('rock',43,38,6,7,5)]),
};

