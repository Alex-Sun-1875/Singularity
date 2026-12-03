const {isIPv4}=require('node:net');
const loopback='http://127.0.0.1:8765/';

function resourceServer(profile,address,appId){
 if(!['test','release'].includes(profile))throw new Error('WeChat supports test or release builds.');
 if(appId&&(!/^wx[0-9a-f]{16}$/.test(appId)||appId==='wx6ac3f5090a6b99c5'))
  throw new Error('Use your registered WeChat game AppID.');
 if(profile==='release'&&(!appId||!address))throw new Error('WeChat release requires a registered AppID and a public HTTPS resource URL.');

 const input=address||loopback;
 const authority=/^https?:\/\/([^/?#\\]+)/i.exec(input)?.[1];
 const url=new URL(input);
 if(!authority||authority.includes('@')||/[?#\\]/.test(input)||url.port==='0')
  throw new Error('Use an HTTP(S) resource URL without credentials, query or fragment.');
 const hostname=url.hostname;
 const canonical=url.href.replace(/\/?$/,'/');
 if(isIPv4(hostname)){
  const [first,second]=hostname.split('.').map(Number);
  const privateNetwork=first===10||(first===172&&second>=16&&second<=31)||(first===192&&second===168);
  if(profile==='test'&&url.protocol==='http:'&&authority.split(':')[0]===hostname){
   if(canonical===loopback)return {url:canonical,mode:'devtools-loopback',urlCheck:false};
   // WeChat exempts the peer's LAN IP when the device and server share a subnet.
   if(privateNetwork)return {url:canonical,mode:'lan-device',urlCheck:true};
  }
 }else if(url.protocol==='https:'&&hostname.includes('.')&&
          hostname.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))&&
          !/(?:^|\.)(?:localhost|local|internal|intranet|lan|home\.arpa|test|invalid|example)$/i.test(hostname)){
  return {url:canonical,mode:'public-https',urlCheck:true};
 }
 throw new Error(profile==='test'?'Use a public HTTPS resource domain or an HTTP RFC1918 IPv4 address on the phone’s LAN.':'WeChat release resources require a public HTTPS download domain.');
}

module.exports={resourceServer};
if(require.main===module){
 try{console.log(JSON.stringify(resourceServer(...process.argv.slice(2))));}
 catch(error){console.error(error.message);process.exitCode=1;}
}
