import {bayPartitions} from './StonebridgeInteriors';
import {TOWN_DOOR_WIDTH} from './Travel';
import type {AreaDef, Building, EnemySpawn, InteractionDef, Obstacle, Point} from '../../core/Contracts';

export const p = (x: number, z: number): Point => ({ x, z });
// Small sheds and homes already at walking scale pass through unchanged.
// Compress only the excess, giving landmarks more room than everyday houses.
const buildingScale:Record<Building['style'],readonly [number,number,number,number]>={
  house:[7,5.5,4.4,.30],
  barn:[7,5.5,4.1,.42],
  inn:[10,8,5.8,.43],
  mill:[12,8,6.8,.42],
  workshop:[8,6,4.4,.40],
  tent:[4,3,2.8,.34],
  gate:[12,6,6,.58],
  tower:[8,7,8,.55],
  ruin:[10,7,4.5,.48],
};

export function building(name: string, style: Building['style'], x: number, z: number, width: number, depth: number, height = 6, enter?: string, rotation?: number): Building {
  const scale=enter==='S01-T2'?buildingScale.inn:enter==='S01-T6'?buildingScale.tent:buildingScale[style];
  const fit=(value:number,base:number)=>Math.round((value-Math.max(0,value-base)*(1-scale[3]))*10)/10;
  return { name, style, x, z, width:fit(width,scale[0]),depth:fit(depth,scale[1]),height:fit(height,scale[2]),
    ...(enter ? { enter } : {}), ...(rotation ? { rotation } : {}) };
}
export function obstacle(kind: string, x: number, z: number, width: number, depth = width, height = 2): Obstacle {
  return { kind, x, z, width, depth, height };
}
export function object(id: string, label: string, action: string, x: number, z: number, description: string, properties: Partial<InteractionDef> = {}): InteractionDef {
  return { id, label, action, x, z, radius: 2.5, description, ...properties };
}
export function evidence(id: string, label: string, x: number, z: number, description: string): InteractionDef {
  return object(id, label, 'inspect', x, z, description, { evidence: id });
}
export function cache(id: string, label: string, item: string, x: number, z: number, description: string, amount = 1): InteractionDef {
  return object(id, label, 'cache', x, z, description, { item, amount });
}
export function enemy(id: string, kind: EnemySpawn['kind'], x: number, z: number): EnemySpawn {
  return { id, kind, x, z };
}
export function area(id: string, name: string, subtitle: string, kind: AreaDef['kind'], palette: AreaDef['palette'], width: number, depth: number, atlas: Point, buildings: Building[], objects: InteractionDef[], enemies: EnemySpawn[] = [], obstacles: Obstacle[] = [], spawn: Point = p(0, -12), checkpoint = false): AreaDef {
  return { id, name, subtitle, kind, palette, width, depth, atlas, spawn, buildings, objects, enemies, exits: [], checkpoint,
    obstacles: [...buildings.map(b => ({ x:b.x, z:b.z, width:b.width, depth:b.depth, height:b.height, kind:'building' })), ...obstacles] };
}

// Human scale indoor floors have cut wall segments, rather than solid building
// boxes masquerading as enterable rooms. Paired door leaves admit both the
// player collider and a readable threshold. All furniture is also collision.
export function townRoom(id: string, name: string, subtitle: string, width: number, depth: number, doors: string, objects: InteractionDef[], furniture: Obstacle[], partitions: Obstacle[], palette: AreaDef['palette'] = 'warm'): AreaDef {
  const walls: Obstacle[] = [];
  for (const side of ['north','east','south','west']) {
    const horizontal = side === 'north' || side === 'south';
    const length = horizontal ? width : depth;
    const fixed = (horizontal ? depth : width) / 2 - .3;
    const sign = side === 'south' || side === 'west' ? -1 : 1;
    const add = (along: number, size: number) => walls.push(obstacle('wall',horizontal ? along : fixed*sign,horizontal ? fixed*sign : along,horizontal ? size : .6,horizontal ? .6 : size,id === 'S01-T6' ? .85 : 2.65));
    if (doors.includes(side[0])) { const size = (length-TOWN_DOOR_WIDTH)/2; add(-(TOWN_DOOR_WIDTH+size)/2,size); add((TOWN_DOOR_WIDTH+size)/2,size); }
    else add(0,length);
  }
  return area(id,name,subtitle,'interior',palette,width,depth,p(18,40),[],objects,[],[...walls,...bayPartitions(id),...partitions,...furniture],p(0,-depth/2+3.8),id === 'S01-T1');
}

