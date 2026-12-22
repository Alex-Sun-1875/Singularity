// All sound sources are original synthesis. Render the wooden throw and a separate one-shot accent for the saved result.
const fs=require('node:fs'),path=require('node:path');
const S=44100,tau=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x)),sq=x=>x*x,lerp=(x,y,t)=>x*(1-t)+t*y;
function produce({period,groups=1,count=1,announce=false,tail=.24}){
 let seed=29004+Math.round(period*1000)+count*112,salt=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const rnd=(a,b)=>lerp(a,b,salt()),noise=()=>rnd(-1,1);
 const cue=count>1?3.16+(groups-1)*.024:period+(groups-1)*.024;
 const N=Math.round((cue+(announce?.48:tail))*S),buf=new Float64Array(N);
 const tmp=new Float64Array(N);
 function osc(at,f,gain,tail,attack=.00013,phase=0,target=buf,drift=0){
   const begin=Math.round(at*S),len=Math.min(N-begin,Math.ceil(tail*7*S));
   const coeff=Math.exp(-1/(S*tail)),rise=Math.exp(-1/(S*attack));let v=gain,a=1,theta=phase;
   const w=tau*f/S;
   for(let j=0;j<len;j++){target[begin+j]+=Math.sin(theta)*v*(1-a);theta+=w*(1+drift*(v/gain));v*=coeff;a*=rise}
 }
 function grain(at,level,attack,decay,lo,hi,type=0,target=buf){
  let h=0,l=0,h2=0;
  const offset=Math.round(at*S),a=1-Math.exp(-tau*hi/S),b=1-Math.exp(-tau*lo/S);
  for(let i=0;i<Math.min(N-offset,Math.round(decay*6*S));i++){
   const t=i/S,k=noise();h+=a*(k-h);h2+=a*(h-h2);l+=b*(h2-l);
   target[offset+i]+=level*(h2-l)*(1-Math.exp(-t/attack))*Math.exp(-t/decay)*(type===1?.74+.22*Math.sin(176*t)+.18*Math.sin(285*t):1);
  }
 }
 // Edge impulse into a finite, lightly damped board. Alter the strike location and orientation each time.
 const wood=[[138,.11,.038],[198,.145,.041],[253,.093,.028],[344,.185,.026],[481,.23,.018],[583,.126,.025],[696,.104,.016],[833,.14,.013],[983,.154,.013],[1164,.098,.011],[1391,.09,.019],[1607,.085,.012],[1993,.063,.009],[2467,.043,.008],[2907,.038,.008],[3414,.03,.006]];
 function contact(at,g,hard,tilt,body=1){
   const strike=rnd(.94,1.06), offset=rnd(.18,.82),wet=rnd(.8,1.2);
   for(const [f,m,d] of wood){
    const position=.30+.7*Math.abs(Math.sin(f*offset*.041));
    osc(at,f*rnd(.982,1.018),g*m*position*(f<900?body*.51:hard*.49)*rnd(.42,1.24),d*wet*.84,.00016,rnd(-1.1,1.1),buf,.020);
   }
   for(const [f,gain,d] of [[1358,.053,.009],[2065,.08,.008],[2724,.092,.006],[3340,.093,.0095],[4106,.07,.0045],[5988,.054,.004],[7363,.034,.003]]){
    osc(at,f*tilt*strike,g*hard*gain*rnd(.37,1.11),d*hard*.52,.00009,rnd(-.5,.5));
   }
   grain(at,g*.94*hard,.00009,.0013,810,8600);
   grain(at+.0012,g*.59,.00016,.0043,225,3620);
   grain(at+.0017,g*.69*body,.0003,.016,120,940);
   if(hard>.65)grain(at+rnd(.002,.005),g*.45*hard,.00008,.0015,2600,11800);
 }
 function slide(at,g,len){
  for(let j=0;j<66;j++){
   const t=salt();
   grain(at+t*len,g*rnd(.05,.25)*Math.sin(t*Math.PI),.0005,rnd(.002,.008),490,rnd(1800,4300))
  }
  grain(at,g*.66,.041,len*.41,140,1940,1)
 }
 // Palm, fingertip, then the throw. No steady tick.
 slide(.002,.24,.195);grain(.025,.128,.046,.098,140,2380,1);grain(.042,.156,.079,.183,180,675,0);
 for(const [offset,g] of [[.016,.09],[.032,.11],[.063,.19],[.106,.29],[.126,.24],[.188,.10],[.197,.09],[.230,.07]])contact(offset,g,1.07,1.09,.24);
 const batch=groups>1,layers=batch?4:count;
 const scale=batch?.59:count===3?.73:count===2?.85:1;
 for(let i=0;i<layers;i++){
  const d=batch?[0,.047,.136,.216][i]:[0,.027,.059][i];
  const tilt=[1,1.167,.87,1.098,.948][i],weight=scale*[1,.67,.57,.52,.48][i];
  for(const [t,g,h] of [[.320,1,.93],[.49,.68,1.18],[.64,.46,.91],[.678,.32,1.24],[.731,.38,.97],[.801,.207,.72],[.857,.16,.91],[.926,.083,.96]]){
   const k=d+period*t+(i?rnd(-.012,.012):t<.66?0:rnd(-.009,.009));
   const amp=g*weight*rnd(.89,1.12);
   if(i&&t>.71&&salt()>.45)continue;contact(k,amp,h,tilt,rnd(.8,1.24));grain(k+.003,amp*.35,.002,.026,150,1230);if(t<.7){contact(k+rnd(.016,.031),amp*.11,.91,tilt,.88);grain(k+.007,amp*.051,.007,.07,155,1070);}if(!batch&&t>.65)contact(k+rnd(.013,.027),amp*rnd(.1,.39),.79,tilt);
   if(t<=.64){contact(k+rnd(.008,.018),amp*rnd(.24,.46),h*.75,tilt,1);grain(k+.008,.18*amp,.001,.019,1800,6900,1)}

  }
 }
 // A short brush during the winner's return is part of the same sound file.
 if(count>1){slide(cue-.415,.047,.28);grain(cue-.38,.137,.122,.105,120,920,1)}
 contact(cue,.18,.72,1.05);
 if(announce){
  // A single short strike, with the quiet wood contact underneath it.
  const level=batch?(count>1?1.17:1.44):count===3?1.26:count===2?1.12:1;
  for(const [hz,gain,decay] of [[392,.009,.057],[784,.025,.096],[1569,.008,.072],[2021.7,.0046,.044],[2798,.0027,.025]]){
   osc(cue+.006,hz,level*gain,decay,.003,0,buf,.0004)
  }
 }
 // Damped tabletop early reflections. A short, diffuse tail adds distance without a long wash.
 for(const [t,g] of [[.007,.105],[.0117,-.074],[.0182,.067],[.0242,.048],[.0304,-.044],[.0407,.034],[.0567,.027]]){
  const shift=Math.round(t*S);for(let k=shift;k<N;k++)tmp[k]+=buf[k-shift]*g;
 }
 let room=new Float64Array(N);
 for(const sec of [.0349,.0411,.0467,.0533,.0575,.061,.0739,.0799]){
   const m=Math.round(S*sec),damper=Math.exp(-sec/.072);let lp=0;
   for(let k=m;k<N;k++){
    lp+=.58*(buf[k-m]+room[k-m]*damper-lp);
    room[k]=lp;tmp[k]+=lp*.077;
   }
 }
 let peak=0,bass=0,filter=0;
 for(let j=0;j<N;j++){
  let v=buf[j]+tmp[j];bass+=.0092*(v-bass);
  filter+=(v-bass-filter)*.73;buf[j]=filter;peak=Math.max(peak,Math.abs(buf[j]));
 }
 const out=Buffer.alloc(N*2+44);
 out.write('RIFF');out.writeUInt32LE(N*2+36,4);out.write('WAVEfmt ',8);out.writeUInt32LE(16,16);
 out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(S,24);out.writeUInt32LE(S*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(N*2,40);
 for(let j=0;j<N;j++){
   let v=.73*(batch?(count>1?.64:.48):count==3?.61:count==2?.78:1)*Math.tanh(buf[j]*1.37/peak)*sq(clamp((N-1-j)/3100));out.writeInt16LE(Math.round(v*32766),44+j*2)
 }
 return out;
}

const {execFileSync}=require('node:child_process');
const folder=path.resolve(__dirname,'../../../src/cocos/assets/resources/audio');
function save(id,wave){
 execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i','pipe:0','-ar','22050','-bitexact',path.join(folder,id+'.wav')],{input:wave});
}
const plain=produce({period:2.4});
save('dice',plain);
save('dice-boss',produce({period:2.05}));
save('dice-pair',produce({period:1.8,count:2}));
save('dice-triple',produce({period:1.8,count:3}));
save('dice-batch',produce({period:1.56,groups:10}));
save('dice-lucky-batch',produce({period:1.8,count:2,groups:10}));
// Difference between identical full-length renders isolates the quiet bell,
// including its tabletop reflections, without a second landing impact.
const full=produce({period:2.4,announce:true});
const reference=produce({period:2.4,tail:.48});
const length=Math.round(S*.48)*2,start=full.length-length;
const bell=Buffer.concat([full.subarray(0,44),full.subarray(start)]);
bell.writeUInt32LE(length+36,4);bell.writeUInt32LE(length,40);
for(let i=0;i<length;i+=2)bell.writeInt16LE(full.readInt16LE(start+i)-reference.readInt16LE(start+i),44+i);
save('dice-perfect',bell);
