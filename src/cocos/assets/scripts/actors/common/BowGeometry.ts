/** W07's grip and limbs use short faces. Only the duplicate straight string
 * spans both tips in the bow's local Y axis (roughly -0.51 to +0.52 m).
 * Collapse those triangles without renumbering the Draw morph's vertices. */
export function ashBowLimbIndices(positions:Float32Array,indices:Uint16Array|Uint32Array){
 let corrected:Uint16Array<ArrayBuffer>|Uint32Array<ArrayBuffer>|undefined;
 for(let i=0;i+2<indices.length;i+=3){
  const a=positions[3*indices[i]+1],b=positions[3*indices[i+1]+1],c=positions[3*indices[i+2]+1];
  if(Math.min(a,b,c)<-.3&&Math.max(a,b,c)>.3){
   corrected??=indices.slice();
   corrected[i+1]=corrected[i+2]=indices[i];
  }
 }
 return corrected;
}
