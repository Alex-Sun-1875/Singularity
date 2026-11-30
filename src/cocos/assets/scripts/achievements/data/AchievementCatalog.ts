import {HIGHLAND_BLUEPRINT_PIECES} from '../../chapters/chapter-02/data/HighlandBlueprints';

export const ACHIEVEMENTS = [
 {id:'FirstJourneyTask',target:1,grade:'common'},
 {id:'FirstTreasureChest',target:1,grade:'common'},
 {id:'FiveTreasureChests',target:5,grade:'rare'},
 {id:'FieldHunter',target:25,grade:'rare'},
 {id:'GreyCaptainDefeated',target:1,grade:'rare'},
 {id:'BridgeWardenDefeated',target:1,grade:'rare'},
 {id:'TreasureTrailCompleted',target:1,grade:'epic'},
 {id:'HomewardBlueprintSet',target:HIGHLAND_BLUEPRINT_PIECES.length,grade:'legendary'},
] as const;

export type AchievementId = typeof ACHIEVEMENTS[number]['id'];
export type AchievementGrade = typeof ACHIEVEMENTS[number]['grade'];
