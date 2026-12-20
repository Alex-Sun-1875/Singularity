export const INN='S01-T1',INN_ARRIVAL={x:0,z:-1.05} as const;
export const PLAYER_RADIUS=.32,TOWN_DOOR_WIDTH=2.6;
// The quarry's normal spawn is inside the opening patrol's exclusion radius.
export const WAYPOINT_ARRIVALS:Readonly<Partial<Record<string,{x:number;z:number}>>> = {
 [INN]:INN_ARRIVAL,H04:{x:0,z:-46},
};
