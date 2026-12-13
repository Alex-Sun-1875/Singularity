import type {EnemyCombatProfile} from '../../combat/data/EnemyCombat';
import {SIDE_BOSS_BRIDGE,SIDE_BOSS_FORGE,SIDE_BOSS_ORDERS} from '../chapter-02/data/SideBosses';
import {configureAshTideCommander} from '../chapter-03/bosses/ash-tide-commander/data/AshTideCommander';
import {configureBlackCrownCommander} from '../chapter-04/bosses/black-crown-adrian/data/BlackCrownCommander';
import {configureBridgeWarden} from '../chapter-02/bosses/bridge-warden/data/BridgeWarden';
import {createCargoReclaimer} from '../chapter-02/bosses/cargo-reclaimer/data/CargoReclaimer';
import {createChainwellWarden,installChainwellFlanks} from '../chapter-02/bosses/chainwell-warden/data/ChainwellWarden';
import {configureDeepgateKeeper} from '../chapter-03/bosses/deepgate-keeper/data/DeepgateKeeper';
import {configureFurnaceColossus} from '../chapter-02/bosses/furnace-colossus/data/FurnaceColossus';
import {configureGreyCaptain,prepareGreyCaptainTemplate} from '../chapter-01/bosses/grey-captain/data/GreyCaptain';
import {configureIronthornJailer} from '../chapter-04/bosses/ironthorn-jailer/data/IronthornJailer';
import {configureOathSentinel} from '../chapter-02/bosses/oath-sentinel/data/OathSentinel';
import {configurePickForeman} from '../chapter-01/bosses/pick-foreman/data/PickForeman';
import {configureRidgebreaker} from '../chapter-02/bosses/ridgebreaker/data/Ridgebreaker';
import {configureRiftwindHunter} from '../chapter-02/bosses/riftwind-hunter/data/RiftwindHunter';
import {createRoadblockWarlord} from '../chapter-02/bosses/roadblock-warlord/data/RoadblockWarlord';
import {configureRunicCustodian} from '../chapter-03/bosses/runic-custodian/data/RunicCustodian';
import {configureSalvageKing} from '../chapter-03/bosses/salvage-king/data/SalvageKing';
import {createGarethProfile,GARETH_ID} from '../chapter-03/bosses/sunken-harbor-knight/data/Gareth';
import {createNailosProfile,NAILOS_ID} from '../chapter-03/bosses/tide-gargoyle/data/Nailos';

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
