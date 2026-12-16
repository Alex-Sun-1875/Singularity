import {BOSS_RESPAWN_SECONDS} from './EquipmentLifecycle';

export const BOSS_LOOT_POLICY={artifact:.01,legendary:.04,epic:.10,epicPity:10,legendaryPity:50,respawnSeconds:BOSS_RESPAWN_SECONDS} as const;
