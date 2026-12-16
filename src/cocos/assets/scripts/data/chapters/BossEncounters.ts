import type {EnemyCombatProfile} from '../combat/EnemyCombat';
import {SIDE_BOSS_BRIDGE,SIDE_BOSS_FORGE,SIDE_BOSS_ORDERS} from './chapter-02/SideBosses';
import {configureAshTideCommander} from './chapter-03/bosses/ash-tide-commander/AshTideCommander';
import {configureBlackCrownCommander} from './chapter-04/bosses/black-crown-adrian/BlackCrownCommander';
import {configureBridgeWarden} from './chapter-02/bosses/bridge-warden/BridgeWarden';
import {createCargoReclaimer} from './chapter-02/bosses/cargo-reclaimer/CargoReclaimer';
import {createChainwellWarden,installChainwellFlanks} from './chapter-02/bosses/chainwell-warden/ChainwellWarden';
import {configureDeepgateKeeper} from './chapter-03/bosses/deepgate-keeper/DeepgateKeeper';
import {configureFurnaceColossus} from './chapter-02/bosses/furnace-colossus/FurnaceColossus';
import {configureGreyCaptain,prepareGreyCaptainTemplate} from './chapter-01/bosses/grey-captain/GreyCaptain';
import {configureIronthornJailer} from './chapter-04/bosses/ironthorn-jailer/IronthornJailer';
import {configureOathSentinel} from './chapter-02/bosses/oath-sentinel/OathSentinel';
import {configurePickForeman} from './chapter-01/bosses/pick-foreman/PickForeman';
import {configureRidgebreaker} from './chapter-02/bosses/ridgebreaker/Ridgebreaker';
import {configureRiftwindHunter} from './chapter-02/bosses/riftwind-hunter/RiftwindHunter';
import {createRoadblockWarlord} from './chapter-02/bosses/roadblock-warlord/RoadblockWarlord';
import {configureRunicCustodian} from './chapter-03/bosses/runic-custodian/RunicCustodian';
import {configureSalvageKing} from './chapter-03/bosses/salvage-king/SalvageKing';
import {createGarethProfile,GARETH_ID} from './chapter-03/bosses/sunken-harbor-knight/Gareth';
import {createNailosProfile,NAILOS_ID} from './chapter-03/bosses/tide-gargoyle/Nailos';

export function installBossEncounters(profiles:Record<string,EnemyCombatProfile>){
 const captain=profiles.BOSS_R1;
 // The optional bosses inherit template attacks before the chapter tuning.
 prepareGreyCaptainTemplate(captain);
 profiles[SIDE_BOSS_FORGE]=createCargoReclaimer(profiles.ELITE_05,captain.attacks.charge);
 profiles[SIDE_BOSS_ORDERS]=createChainwellWarden(profiles.ELITE_06);
 installChainwellFlanks(profiles);
 profiles[SIDE_BOSS_BRIDGE]=createRoadblockWarlord(captain);

 configureGreyCaptain(captain);
 configureBridgeWarden(profiles.BOSS_R2);
 configureRidgebreaker(profiles.BEAST_RIDGEBREAKER);
 configureAshTideCommander(profiles.BOSS_R3);
 configureBlackCrownCommander(profiles.BOSS_R4);
 configurePickForeman(profiles.ELITE_01);
 configureRiftwindHunter(profiles.ELITE_02);
 configureSalvageKing(profiles.ELITE_03);
 configureIronthornJailer(profiles.ELITE_04);
 configureFurnaceColossus(profiles.ELITE_05);
 configureOathSentinel(profiles.ELITE_06);
 configureDeepgateKeeper(profiles.ELITE_07);
 configureRunicCustodian(profiles.ELITE_08);
 profiles[GARETH_ID]=createGarethProfile();
 profiles[NAILOS_ID]=createNailosProfile();
}
