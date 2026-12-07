const identifier='[\\w$]+';
const iosBufferUpload=/(\b[\w$]+\.os===[\w$]+\.IOS)&&2&[\w$]+\.memUsage&&0===[\w$]+&&[\w$]+===[\w$]+\.byteLength\?[\w$]+\.bufferData\([\w$]+\.glTarget,[\w$]+,[\w$]+\.DYNAMIC_DRAW\):/g;

function replaceOnce(source,pattern,label,replace){
 const matches=[...source.matchAll(pattern)];
 if(matches.length!==1)throw Error(`Expected one Cocos Creator 3.8.8 ${label} upload path`);
 const match=matches[0];
 return source.slice(0,match.index)+replace(match)+source.slice(match.index+match[0].length);
}

function iosUploadCondition(engine){
 const iosChecks=new Set([...engine.matchAll(iosBufferUpload)].map(match=>match[1]));
 if(iosChecks.size!==1)throw Error('Expected one Cocos Creator 3.8.8 WebGL buffer orphaning condition');
 const [ios]=iosChecks;
 return ios;
}

function compactMeshUploads(engine){
 const ios=iosUploadCondition(engine);
 const uploadToIA=`var (${identifier})=this\\._subModels\\[0\\]\\.inputAssembler;\\2\\.vertexBuffers\\[0\\]\\.update\\(this\\._vdataF32\\)`;
 const segments=new RegExp(`\\.updateIA=function\\((${identifier})\\)\\{${uploadToIA}(,\\2\\.firstIndex=0,\\2\\.indexCount=this\\._indexCount\\*\\1,\\2\\.vertexCount=this\\._iaVertCount\\})`,'g');
 const particles=new RegExp(`\\.updateIA=function\\((${identifier})\\)\\{if\\(this\\._useInstance\\)this\\.updateIAIns\\(\\1\\);else\\{if\\(\\1<=0\\)return;${uploadToIA}(,\\2\\.firstIndex=0,\\2\\.indexCount=this\\._indexCount\\*\\1,\\2\\.vertexCount=this\\._iaVertCount\\}\\})`,'g');
 const instances=new RegExp(`\\.updateIAIns=function\\((${identifier})\\)\\{if\\(!\\(\\1<=0\\)\\)\\{${uploadToIA}(,\\2\\.instanceCount=\\1,\\2\\.firstIndex=0,\\2\\.indexCount=this\\._indexCount,\\2\\.instanceCount=\\1,\\2\\.vertexCount=this\\._iaVertCount\\}\\})`,'g');

 // The shared buffers retain their capacity, indices and input assembler. Only
 // vertices the existing draw range can read need to be sent to the GPU.
 // Keep the original iOS path, which can replace the whole HOST buffer store.
 const upload=(ia,vertices)=>`${ia}.vertexBuffers[0].update(${ios}?this._vdataF32:this._vdataF32.subarray(0,(${vertices})*${ia}.vertexBuffers[0].stride/4))`;
 let patched=replaceOnce(engine,segments,'line',([,count,ia,tail])=>
  `.updateIA=function(${count}){var ${ia}=this._subModels[0].inputAssembler;(${count}>0||${ios})&&${upload(ia,`(${count}+1)*this._vertCount`)}${tail}`);
 patched=replaceOnce(patched,particles,'particle vertices',([,count,ia,tail])=>
  `.updateIA=function(${count}){if(this._useInstance)this.updateIAIns(${count});else{if(${count}<=0)return;var ${ia}=this._subModels[0].inputAssembler;${upload(ia,`${count}*this._vertCount`)}${tail}`);
 patched=replaceOnce(patched,instances,'particle instances',([,count,ia,tail])=>
  `.updateIAIns=function(${count}){if(!(${count}<=0)){var ${ia}=this._subModels[0].inputAssembler;${upload(ia,count)}${tail}`);
 const instancedBatch=/(\b[\w$]+)\.ia\.instanceCount=\1\.count,([\w$]+)\.updateBuffer\(\1\.vb,\1\.data\)/g;
 patched=replaceOnce(patched,instancedBatch,'instanced batch',([,item,command])=>
  `${item}.ia.instanceCount=${item}.count,${command}.updateBuffer(${item}.vb,${ios}?${item}.data:${item}.data.subarray(0,${item}.count*${item}.stride))`);

 const uiIndex=new RegExp(`(new Uint16Array\\(this\\.iData\\.buffer,0,${identifier}\\),${identifier}=${identifier}\\.vertexBuffers\\[0\\];[^{}]*?),(${identifier})\\.indexBuffer\\.update\\((${identifier})\\)(?=\\}this\\.dirty=!1)`,'g');
 return replaceOnce(patched,uiIndex,'UI indices',([,prefix,ia,data])=>`${prefix};{
 const indexBuffer=${ia}.indexBuffer;
 const handle=indexBuffer.getGpuBuffer?.()?.glBuffer;
 if(${ios}||!handle){indexBuffer.update(${data});}
 else{
  // This path owns writes to the UI index buffer. A new handle, resize or
  // changed draw order must publish data even when the old prefix matched.
  const saved=this.__singularityUiIndices??(this.__singularityUiIndices=new WeakMap());
  const last=saved.get(indexBuffer);
  const sameStorage=last&&last.handle===handle&&last.size===indexBuffer.size;
  let same=sameStorage&&last.count===${data}.length;
  if(same){for(let i=0;i<${data}.length;++i){if(last.indices[i]!==${data}[i]){same=false;break;}}}
  if(!same){
   indexBuffer.update(${data});
   const indices=sameStorage&&last.indices.length>=${data}.length?last.indices:new Uint16Array(indexBuffer.size/2);
   indices.set(${data});
   saved.set(indexBuffer,{handle,size:indexBuffer.size,count:${data}.length,indices});
  }
 }
}`);
}

function compactSkinningUploads(engine){
 const ios=iosUploadCondition(engine);
 const skinning=/(if\(this\._realTimeTextureMode\)this\._updateRealTimeJointTextureBuffer\(\);)else for\(var ([\w$]+)=0;\2<this\._buffers\.length;\2\+\+\)this\._buffers\[\2\]\.update\(this\._dataArray\[\2\]\);return!0/g;
 return replaceOnce(engine,skinning,'uniform skinning',([,texture])=>`${texture}else{
 const data=this._dataArray;
 let uploads=data;
 if(!(${ios})&&this._buffers.length){
  // A skeleton bind creates new arrays and buffers. Preserve the full UBO
  // layout, but upload only through the last written joint in each palette.
  let palette=this.__singularityJointUploads;
  if(palette?.source!==data[0]){
   const ends=new Array(this._buffers.length).fill(0);
   for(const joint of this._joints){
    for(let i=0;i<joint.buffers.length;++i){
     const buffer=joint.buffers[i];
     ends[buffer]=Math.max(ends[buffer],(joint.indices[i]+1)*12);
    }
   }
   const views=ends.map((end,index)=>end>0&&end<data[index].length?data[index].subarray(0,end):data[index]);
   palette=this.__singularityJointUploads={source:data[0],views};
  }
  uploads=palette.views;
 }
 for(let i=0;i<this._buffers.length;++i)this._buffers[i].update(uploads[i]);
}return!0`);
}

module.exports={compactMeshUploads,compactSkinningUploads};
