import type {CreateBossVisuals} from '../../combat/runtime/BossVisuals';
import {GreyCaptainEffects} from '../chapter-01/bosses/grey-captain/runtime/GreyCaptainEffects';
import {BridgeWardenEffects} from '../chapter-02/bosses/bridge-warden/runtime/BridgeWardenEffects';
import {SIDE_BOSS_ORDERS} from '../../data/chapters/chapter-02/SideBosses';
import {ChainwellEffects} from '../chapter-02/bosses/chainwell-warden/runtime/ChainwellEffects';
import {HRAG_ID} from '../../data/chapters/chapter-01/bosses/hrag/Hrag';
import {createHragMotion} from '../chapter-01/bosses/hrag/runtime/HragMotion';
import {createHragFlames} from '../chapter-01/bosses/hrag/runtime/HragFlames';
import {HragEffects} from '../chapter-01/bosses/hrag/runtime/HragEffects';
import {GARETH_ID} from '../../data/chapters/chapter-03/bosses/sunken-harbor-knight/Gareth';
import {GarethEffects} from '../chapter-03/bosses/sunken-harbor-knight/runtime/GarethEffects';
import {NAILOS_ID} from '../../data/chapters/chapter-03/bosses/tide-gargoyle/Nailos';
import {NailosEffects} from '../chapter-03/bosses/tide-gargoyle/runtime/NailosEffects';

export const BOSS_MODEL_MOTIONS:Readonly<Partial<Record<string,typeof createHragMotion>>>={
 [HRAG_ID]:createHragMotion,
};

export const BOSS_MODEL_APPEARANCES:Readonly<Partial<Record<string,typeof createHragFlames>>>={
 [HRAG_ID]:createHragFlames,
};

export const createBossVisuals:CreateBossVisuals=context=>({
 BOSS_R1:new GreyCaptainEffects(context),
 BOSS_R2:new BridgeWardenEffects(context),
 [SIDE_BOSS_ORDERS]:new ChainwellEffects(context),
 [HRAG_ID]:new HragEffects(context),
 [GARETH_ID]:new GarethEffects(context),
 [NAILOS_ID]:new NailosEffects(context),
});
