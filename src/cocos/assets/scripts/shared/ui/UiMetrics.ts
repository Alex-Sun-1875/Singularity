/** Logical pixels for interface layout. Painted source pixels and touch bounds are independent. */
const space={related:4,control:8,section:12,panel:16} as const;
export const UI_METRICS={
 space, radius:{compact:4,card:8,panel:12}, touch:{minimum:48,gap:space.control},
} as const;
