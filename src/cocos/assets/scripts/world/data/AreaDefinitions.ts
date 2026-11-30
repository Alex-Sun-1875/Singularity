import type {AreaDef, Building, EnemySpawn, InteractionDef, Obstacle, Point} from '../../core/Contracts';

export const p = (x: number, z: number): Point => ({ x, z });
export function building(name: string, style: Building['style'], x: number, z: number, width: number, depth: number, height = 6, enter?: string, rotation?: number): Building {
  return { name, style, x, z, width, depth, height, ...(enter ? { enter } : {}), ...(rotation ? { rotation } : {}) };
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
// boxes masquerading as enterable rooms. Four metre door gaps admit both the
// player collider and a readable threshold. All furniture is also collision.
export function townRoom(id: string, name: string, subtitle: string, width: number, depth: number, doors: string, objects: InteractionDef[], furniture: Obstacle[], partitions: Obstacle[], palette: AreaDef['palette'] = 'warm'): AreaDef {
  const walls: Obstacle[] = [];
  for (const side of ['north','east','south','west']) {
    const horizontal = side === 'north' || side === 'south';
    const length = horizontal ? width : depth;
    const fixed = (horizontal ? depth : width) / 2 - .3;
    const sign = side === 'south' || side === 'west' ? -1 : 1;
    const add = (along: number, size: number) => walls.push(obstacle('wall',horizontal ? along : fixed*sign,horizontal ? fixed*sign : along,horizontal ? size : .6,horizontal ? .6 : size,id === 'S01-T6' ? 1.3 : 3.2));
    if (doors.includes(side[0])) { const size = (length-4)/2; add(-2-size/2,size); add(2+size/2,size); }
    else add(0,length);
  }
  return area(id,name,subtitle,'interior',palette,width,depth,p(18,40),[],objects,[],[...walls,...partitions,...furniture],p(0,-7),id === 'S01-T1');
}

