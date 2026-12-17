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
