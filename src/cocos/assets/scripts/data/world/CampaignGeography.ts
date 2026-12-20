import type {Point} from '../../core/Contracts';
import {AREAS} from './WorldData';

export const CAMPAIGN_ATLAS:Record<string,Point>=Object.fromEntries(
 Object.values(AREAS).map(area=>[area.id,area.atlas]),
);
