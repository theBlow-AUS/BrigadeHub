// Parsers for exports from NSW RFS systems. Only the columns we need are read: no emails, phone numbers or addresses.
export const norm=s=>String(s||'').toLowerCase().replace(/[^a-z' -]/g,' ').replace(/\s+/g,' ').trim();
const cell=v=>typeof v==='number'?String(Math.round(v)):String(v==null?'':v).trim();
const D=v=>{if(v instanceof Date)return v;const d=new Date(String(v||'').trim().replace(' ','T'));return isNaN(d)?null:d};
const iso=v=>{const d=D(v);return d?d.toISOString().slice(0,10):''};
const col=(h,n)=>h.findIndex(x=>String(x).trim().toLowerCase()===n);
export function loadXLSX(){return window.XLSX?Promise.resolve(window.XLSX):new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=()=>ok(window.XLSX);s.onerror=()=>no(new Error('Could not load the spreadsheet reader. Check your connection.'));document.head.appendChild(s)})}
export async function readFile(f){const X=await loadXLSX(),wb=X.read(await f.arrayBuffer(),{type:'array',cellDates:true});return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''})}
export function detect(R){const H=R.slice(0,25).map(r=>r.map(c=>String(c).trim().toLowerCase())),has=(...k)=>H.findIndex(r=>k.every(x=>r.includes(x)));let i;
 if((i=has('personnel number','qual id'))>=0)return{k:'qual',h:i};if((i=has('member id','name','rank'))>=0)return{k:'mem',h:i};return null}
export function parseMem(R,h){const c=n=>col(R[h],n),[id,nm,rk,ro]=['member id','name','rank','role'].map(c);
 return R.slice(h+1).filter(r=>r[id]).map(r=>({rfsId:cell(r[id]),name:String(r[nm]).trim(),rank:String(r[rk]||'').trim(),roles:String(r[ro]||'').split(',').map(x=>x.trim()).filter(Boolean)}))}
export function parseQual(R,h){const c=n=>col(R[h],n),[id,nm,ty,qi,ab,qn,vf,vt]=['personnel number','full name','qual type','qual id','qual abbrev.','qual name','valid from','valid to'].map(c),seen=new Set(),out=[];
 R.slice(h+1).forEach(r=>{if(!r[id])return;const x={rfsId:cell(r[id]),legal:String(r[nm]).trim(),q:cell(r[qi]),t:String(r[ty]||''),ab:String(r[ab]||''),n:String(r[qn]||''),vf:iso(r[vf]),vt:iso(r[vt])},k=[x.rfsId,x.q,x.vf,x.vt].join('|');if(!seen.has(k)){seen.add(k);out.push(x)}});return out}
// "Alexander Milgate (Alex)" -> ["Alexander Milgate","Alex Milgate"]
export const variants=n=>{const b=String(n).replace(/\([^)]*\)/g,'').trim(),k=String(n).match(/\(([^)]*)\)/),p=b.split(/\s+/);return[b].concat(k&&p.length?[k[1]+' '+p[p.length-1]]:[])};
// ---- Attendance sources (ACTIV responses, BIRS personnel activity) ----
export const lt=d=>{if(!d)return '';const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`};
const AU=s=>{const m=String(s||'').trim().match(/^(\d\d)\/(\d\d)\/(\d{4})(?:\s+(\d\d):(\d\d))?/);return m?new Date(+m[3],m[2]-1,+m[1],+(m[4]||0),+(m[5]||0)):null};
const Yf=v=>String(v).trim().toUpperCase()==='Y';
export const person=s=>{const m=String(s).match(/^\s*([^,]+),\s*(.*?)\s*\(\s*(\d+)\s*\)\s*$/);return m?{last:m[1].trim(),first:m[2].trim(),raw:m[3]}:null};
export function detectAtt(R){const H=R.slice(0,25).map(r=>r.map(c=>String(c).trim().toLowerCase())),has=(...k)=>H.findIndex(r=>k.every(x=>r.includes(x)));let i;
 if((i=has('message id','user name'))>=0)return{k:'activ',h:i};if((i=has('person','incidentid'))>=0)return{k:'birsCsv',h:i};if(has('inc. no')>=0)return{k:'birsX',h:0};return null}
export function parseActiv(R,h){const c=n=>col(R[h],n),[a,b,e,f,g]=['message id','content','user name','attending','date created'].map(c);
 return R.slice(h+1).filter(r=>r[a]&&r[e]).map(r=>({content:String(r[b]||''),user:String(r[e]).trim(),att:String(r[f]).trim(),date:D(r[g])}))}
export function parseBirsCsv(R,h){const c=n=>col(R[h],n),[p,dt,inc,ty,ap,st,pv,pb,d1,d3,cl,ca,ij]=['person','incidentdate','incidentid','incidenttype','appliance','stationresponse','privatevehicle','primarybrigade','driver','textbox291','textbox18','caba','injuries'].map(c);
 return R.slice(h+1).map(r=>({p:person(r[p]),date:AU(r[dt]),inc:cell(r[inc]),type:String(r[ty]||'').trim(),mode:Yf(r[ap])?'Appliance':Yf(r[st])?'Station':Yf(r[pv])?'Private vehicle':'Other',prim:Yf(r[pb]),c1:Yf(r[d1]),c3:Yf(r[d3]),cl:Yf(r[cl]),caba:Yf(r[ca]),inj:Yf(r[ij])})).filter(x=>x.p&&x.date)}
export function parseBirsX(R){const li=R.findIndex(r=>r.some(x=>String(x).trim().toLowerCase()==='private vehicle'));if(li<0)return[];const L={};R[li].forEach((x,i)=>{const k=String(x).trim().toLowerCase();if(k)L[k]=i});let cur=null;const out=[];
 R.slice(li+1).forEach(r=>{const pc=r.find(x=>person(x));if(pc){cur=person(pc);return}const dc=r.findIndex(x=>/^\d\d\/\d\d\/\d{4}/.test(String(x)));if(dc<0||!cur)return;const f=k=>Yf(r[L[k]]);
  out.push({p:cur,date:AU(r[dc]),inc:cell(r[L['inc. no']]),type:String(r[L['type of call']]||'').trim(),mode:f('appliance')?'Appliance':f('station')?'Station':f('private vehicle')?'Private vehicle':'Other',prim:f('primary brigade'),c1:f('code 1'),c3:f('code 3'),cl:f('crew leader'),caba:f('caba'),inj:f('injuries')})});return out}
