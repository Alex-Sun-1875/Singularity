// Hand-drawn, text-free components for the spirit album. Run with Node from src/cocos.
const {Resvg}=require('@resvg/resvg-js'),fs=require('node:fs'),path=require('node:path');
const assets=path.resolve(__dirname,'../assets');
const tiles={},parts=[],defs=[];
function piece(name,x,y,w,h,svg){
 tiles[name]=[x*2,y*2,w*2,h*2];
 parts.push('<g transform="translate('+x+' '+y+')">'+svg+'</g>');
}
function grad(id,colors,mode='v'){
 const kind=mode==='r'?'radialGradient':'linearGradient',dir=mode==='r'?'':mode==='h'?'x2="1" y2="0"':'x2="0" y2="1"';
 defs.push('<'+kind+' id="'+id+'" '+dir+'>'+colors.map(([offset,color,opacity=1])=>'<stop offset="'+offset+'" stop-color="#'+color+'" stop-opacity="'+opacity+'"/>').join('')+'</'+kind+'>');
}
const url=id=>'url(#'+id+')';
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const pt=(i,r,n=10)=>[Math.sin(i*Math.PI*2/n)*r,-Math.cos(i*Math.PI*2/n)*r].map(a=>a.toFixed(2)).join(',');
const pathD=(d,fill,line='none',width=1)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+line+'" stroke-width="'+width+'" stroke-linejoin="round"/>';
const circ=(r,fill,line='none',width=1)=>'<circle r="'+r+'" fill="'+fill+'" stroke="'+line+'" stroke-width="'+width+'"/>';
const group=(x,y,svg)=>'<g transform="translate('+x+' '+y+')">'+svg+'</g>';
const rect=(w,h,id)=>'<rect width="'+w+'" height="'+h+'" fill="'+url(id)+'"/>';
grad('bronze',[[0,'fff5c4'],[.09,'c38743'],[.23,'734323'],[.51,'edc88b'],[.69,'905327'],[.92,'c68c46'],[1,'fff2b5']]);
grad('light',[[0,'fff6cd'],[.42,'ffdc81'],[.62,'c5823a'],[1,'ffe39e']]);
grad('iron',[[0,'60878e'],[.48,'243b46'],[.52,'15202c'],[1,'30535e']]);
grad('cloth',[[0,'1c1109',0],[.25,'1c1109',.02],[.52,'180e07',.16],[.68,'160e07',.72],[.84,'170f09',.96],[1,'120c08']]);
grad('bloom',[[0,'ffec9b',.95],[.25,'ffc757',.5],[.58,'ed8d25',.2],[1,'ec8f18',0]],'r');
grad('veil',[[0,'1b1109',0],[.84,'140d08',.86],[1,'0e0906',.97]]);
grad('teal',[[0,'20786d'],[.5,'164c4b'],[1,'123138']]);
grad('royal',[[0,'476885'],[.54,'243c55'],[1,'152638']]);
grad('paper',[[0,'8e5731'],[.46,'5a3622'],[1,'381f17']]);
grad('stripe',[[0,'ffffff',0],[.16,'ffffff',.8],[.45,'ffffff'],[.84,'ffffff',.8],[1,'ffffff',0]],'h');
grad('ribbon',[[0,'fff9d9'],[.4,'ffc36a'],[1,'b9681c']]);
const glint=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+r+')">'+circ(2,url('bloom'))+pathD('M0,-1Q.07,-.1 .76,0Q.08,.06 0,1Q-.09,.06 -.76,0Q-.08,-.08 0,-1','#ffefca')+'</g>';
piece('night',164,2,28,220,rect(28,220,'veil'));
piece('trim',2,2,158,220,rect(158,220,'cloth')+
 pathD('M2 2H156V218H2Z','none','#100b08',4)+
 pathD('M2 2H156V218H2Z','none',url('bronze'),1.6)+
 pathD('M5 4H153V216H5Z','none','#f7d78766',.65)+
 seq(4,i=>'<g transform="translate('+(i%2?158:0)+' '+(i>1?220:0)+') scale('+(i%2?-1:1)+' '+(i>1?-1:1)+')">'+
 pathD('M1 1H38L21 4L14 4L4 14L4 21L1 35Z',url('bronze'),'#3a2415',.6)+
 pathD('M3 3H18L9 6L4 13Z','#f9dca0')+pathD('M4 22L6 26L4 33L2 26Z','#c49857')+'</g>')+
 pathD('M20 217H62L79 214L96 217H138M14 3H63L79 6L95 3H144','none','#ffe4a8',.8)+
 pathD('M73 4L79 1L85 4L79 8Z M73 216L79 212L85 216L79 219Z',url('light'),'#5b371d',.7)+glint(128,3,1.45));
// Tint the rails with the same quality color as the name, leaving bronze corner caps exposed.
grad('enamel',[[0,'ffffff'],[.16,'bcbcbc'],[.34,'f1f1f1'],[.55,'bcbcbc'],[.76,'ffffff'],[.94,'d3d3d3'],[1,'ffffff']]);
piece('inlay',700,2,158,220,
 pathD('M2.4 20V200M155.6 20V200M24 2.3H71M87 2.3H134M24 217.7H71M87 217.7H134','none',url('enamel'),2.8)+
 pathD('M4.8 21V199M153.2 21V199M21 4.8H63M95 4.8H137M21 215.2H63M95 215.2H137','none','#ffffffaf',.95)+
 pathD('M76 4L79 2L82 4L79 6ZM76 216L79 214L82 216L79 218Z','#ffffff'));
piece('sun',196,2,96,96,rect(96,96,'bloom')+glint(48,48,22));
const star=(edge,tip)=>'M'+Array.from({length:10},(_,i)=>pt(i,i%2?tip:edge)).join('L')+'Z';
const facets=['#ffe99b','#ffe8a4','#eba039','#ffd861','#bf6d16','#ea9630','#ffce54','#ffe897','#fffad9','#ffc043'];
piece('star',296,2,74,74,group(37,37,circ(37,url('bloom'))+pathD(star(30,14.8),'#b86e18','#5d360f',2)+
 seq(10,i=>pathD('M0,0L'+pt(i,i%2?14:29)+'L'+pt(i+1,i%2?29:14)+'Z',facets[i],facets[i],.35))+
 pathD(star(30,14.5),'none','#fff1b5',1.4)+glint(-7,-15,7)));
// Small card stars need a heavier outline than the large contract slots.
piece('outline',508,172,74,74,group(37,37,pathD(star(28,14),'#170e09c0','#140c07',9)+pathD(star(28,14),'none','#edc17e',5.5)));
piece('hollow',374,2,74,74,group(37,37,pathD(star(29,14),'#100e10',url('bronze'),2)+pathD(star(23,10),'#302c2a','#64472f',.85)));
piece('target',452,2,74,74,group(37,37,circ(37,url('bloom'))+pathD(star(29,14),'#683f17','#ffe196',2.5)+pathD(star(23,11),'#472918','#c48b37',.85)+glint(8,-14,4)));
piece('crystal',530,2,50,70,pathD('M8 19L36 4L45 24L18 65L4 40Z','#dd8838','#ffe6ac',2)+pathD('M8 19L36 4L21 29Z','#fff8d0')+pathD('M36 4L45 24L21 29Z','#ffb534')+pathD('M4 40L21 29L18 65Z','#88401e')+pathD('M45 24L21 29L18 65Z',url('ribbon'))+pathD('M8 19L21 29L36 4M4 40L21 29L45 24M21 29L18 65','none','#ffe5a1',1.8)+glint(10,20,5));
const blade=pathD('M-2 5L-3 -13L0 -20L3 -13L2 5ZM-9 3H9V6H2V14H4L0 19L-4 14H-2V6H-9Z',url('light'),'#462a13',.8)+pathD('M0 -17L1 4H-1Z','#fff3ca');
const shield=pathD('M0 -17Q7 -11 15 -12L13 3Q11 12 0 19Q-12 11 -13 3L-15 -12Q-6 -11 0 -17Z',url('light'),'#412916',.9)+pathD('M0 -12Q6 -8 10 -8L9 2Q8 8 0 14Q-8 8 -9 2L-10 -8Q-6 -8 0 -12Z','#846141')+pathD('M0 -11Q6 -7 9 -7L8 1Q7 7 0 13Z',url('light'));
['attack','guard','swap','blank'].forEach((id,i)=>{
 const motif=i===0?'<g transform="rotate(44)">'+blade+'</g><g transform="rotate(-44)">'+blade+'</g>':i===1?shield:i===2?
 pathD('M-18 -4H16L7 -13M18 4H-16L-7 13','none',url('light'),3):
 pathD('M-10 0H10M0 -10V10','none',url('light'),2.4);
 piece(id,196+i*70,102,66,66,group(33,33,
  circ(31,'#171212',url('bronze'),1.8)+circ(27,url(i===1?'iron':'paper'),url('light'),1.15)+circ(23,'#161315a0','#251b16',1.2)+motif+glint(-19,-18,5)));
});
['banner','jade','blue'].forEach((id,i)=>piece(id,196+i*104,172,100,32,
 pathD('M3 1H99L90 16L99 31H3L0 27V5Z',url(['paper','teal','royal'][i]),url('bronze'),1)+
 pathD('M4 4H94M4 28H94','none','#d2b78966',.8)));
piece('meter',2,226,256,14,rect(256,14,'ribbon')+pathD('M0 1H256','none','#fff1c2',1));
piece('line',2,244,256,3,rect(256,3,'stripe'));
piece('medal',476,80,84,84,group(42,42,circ(41,'#1a1510',url('bronze'),2)+circ(36,url('paper'),url('light'),1.4)+
 circ(32,'#20150d','#bf8d4b',.5)+seq(4,i=>'<g transform="rotate('+90*i+')">'+pathD('M-4 -37L0 -42L4 -37L0 -31Z',url('light'))+'</g>')+
 '<g transform="scale(1.38)">'+pathD('M-16 -4H15L7 -12M16 4H-15L-7 12','none',url('light'),2.4)+'</g>'+glint(-22,-26,5)));
piece('atlas',584,2,110,130,'<g transform="translate(0,10)">'+
 pathD('M10 6H48V44H10ZM62 6H100V44H62ZM10 59H48V97H10ZM62 59H100V97H62Z',url('light'))+'</g>');
piece('large',584,136,108,64,pathD('M3 4H31V60H3ZM40 4H68V60H40ZM77 4H105V60H77Z',url('light')));
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1728" height="504" viewBox="0 0 864 252"><defs>'+defs.join('')+'</defs>'+parts.join('')+'</svg>';
const png=new Resvg(svg).render().asPng();
fs.writeFileSync(path.join(assets,'resources/ui/quiet-bronze/spirit-cards-v3.png'),png);
fs.writeFileSync(path.join(assets,'scripts/pets/runtime/SpiritArt.ts'),'// Generated by tools/build-spirit-skin.cjs\nexport const SPIRIT_ART={\n'+Object.entries(tiles).map(([id,coords])=>' '+id+':['+coords+'],').join('\n')+'\n} as const;\n');
