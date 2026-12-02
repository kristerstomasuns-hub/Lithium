import {isIP} from 'node:net';
export const POLICY_KEYS=['enabled','role','antiVpn','antiProxy','antiTor','antiHosting','antiAlt','minAccountAge'] as const;
export type Policy={enabled:boolean;role:string;antiVpn:boolean;antiProxy:boolean;antiTor:boolean;antiHosting:boolean;antiAlt:boolean;minAccountAge:boolean};
export function validPolicy(p:unknown):p is Policy{
 if(!p||typeof p!=='object'||Array.isArray(p))return false;
 const v=p as Record<string,unknown>;
 return Object.keys(v).length===POLICY_KEYS.length&&POLICY_KEYS.every(k=>Object.hasOwn(v,k))&&typeof v.role==='string'&&(v.role===''||/^\d{17,20}$/.test(v.role))&&POLICY_KEYS.every(k=>k==='role'||typeof v[k]==='boolean');
}
export async function sha256(value:string){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(b=>b.toString(16).padStart(2,'0')).join('');}
export const policyHash=(p:Policy)=>sha256(JSON.stringify(Object.fromEntries(POLICY_KEYS.map(k=>[k,p[k]]))));
export function equal(a:string,b:string){if(a.length!==b.length||!a.length)return false;let r=0;for(let i=0;i<a.length;i++)r|=a.charCodeAt(i)^b.charCodeAt(i);return r===0;}
export async function botAuthed(req:Request,digest:string){const token=req.headers.get('authorization')?.match(/^Bearer\s+([^\s]+)$/i)?.[1];return !!token&&/^[a-f0-9]{64}$/.test(digest)&&equal(await sha256(token),digest);}
export function publicIp(raw:string|null){
 if(!raw||raw!==raw.trim()||raw.includes(',')||raw.includes('%'))return null;
 const version=isIP(raw);if(!version)return null;
 if(version===4){const a=raw.split('.').map(Number);if(a[0]===0||a[0]===10||a[0]===127||a[0]>=224||a[0]===169&&a[1]===254||a[0]===172&&a[1]>=16&&a[1]<=31||a[0]===192&&a[1]===168||a[0]===100&&a[1]>=64&&a[1]<=127||a[0]===198&&[18,19].includes(a[1]))return null;return a.join('.');}
 const canonical=new URL(`https://[${raw}]/`).hostname.slice(1,-1).toLowerCase();if(canonical==='::'||canonical==='::1'||/^(?:fc|fd|fe[89ab]|ff)/i.test(canonical)||canonical.startsWith('::ffff:'))return null;return canonical;
}
export function trustedIp(req:Request){return publicIp(req.headers.get('cf-connecting-ip'));}
export async function hmac(secret:string,value:string){if(secret.length<32)throw new Error('Association secret missing');const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return [...new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value)))].map(b=>b.toString(16).padStart(2,'0')).join('');}
export async function makeDevice(secret:string,now=Date.now()){const random=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const value=`${random}.${Math.floor(now/1000)+30*86400}`;return `${value}.${await hmac(secret,'cookie:'+value)}`;}
export async function validDevice(token:string|undefined,secret:string,now=Date.now()){if(!token||!/^[a-zA-Z0-9_-]{43}\.\d{10}\.[a-f0-9]{64}$/.test(token))return false;const [random,expiry,signature]=token.split('.');const expires=Number(expiry)*1000;if(expires<=now||expires>now+31*86400000)return false;return equal(signature,await hmac(secret,`cookie:${random}.${expiry}`));}
export const oldEnough=(id:string,now=Date.now())=>/^\d{17,20}$/.test(id)&&now-Number((BigInt(id)>>22n)+1420070400000n)>=7*86400000;
export function proxyResult(json:unknown,ip:string){
 const j=json as Record<string,any>;if(!j||!['ok','warning'].includes(j.status))return null;
 const d=j[ip]?.detections;if(!d||['vpn','proxy','tor','hosting'].some(k=>typeof d[k]!=='boolean'))return null;
 return {vpn:d.vpn as boolean,proxy:d.proxy as boolean,tor:d.tor as boolean,hosting:d.hosting as boolean};
}
export async function networkCheck(ip:string,key:string,fetcher:typeof fetch=fetch){
 if(!key||!publicIp(ip))return null;
 try{const response=await fetcher(`https://proxycheck.io/v3/${encodeURIComponent(ip)}?key=${encodeURIComponent(key)}&tag=0`,{redirect:'error',signal:AbortSignal.timeout(4000)});if(!response.ok)return null;const length=Number(response.headers.get('content-length'));if(length>64000)return null;const reader=response.body?.getReader();if(!reader)return null;let size=0;const chunks:Uint8Array[]=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>64000)return null;chunks.push(value);}}finally{await reader.cancel();}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}return proxyResult(JSON.parse(new TextDecoder().decode(bytes)),ip);}catch{return null;}
}
export async function readBody(req:Request,limit=8000){if(Number(req.headers.get('content-length'))>limit)throw new Error('Body too large');const reader=req.body?.getReader();if(!reader)throw new Error('Missing body');let text='',bytes=0;const decoder=new TextDecoder();try{for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>limit)throw new Error('Body too large');text+=decoder.decode(value,{stream:true});}}finally{await reader.cancel();}return JSON.parse(text+decoder.decode());}
