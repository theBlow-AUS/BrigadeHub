import {esc} from '../js/util.js';
import {uid} from '../js/checklists.js';
import {readFile,detectAtt,parseActiv,parseBirsCsv,parseBirsX,lt,norm} from '../js/importers.js';
const MON={january:0,february:1,march:2,april:3,may:4,june:5,july:6,august:7,september:8,october:9,november:10,december:11};
const dtp=(ds,tm,yr)=>{const m=ds.trim().split(/\s+/),[h,mi]=tm.split(':');return new Date(m[2]?+m[2]:yr,MON[m[1].toLowerCase()],+m[0],+h,+mi)};
const EV=/^Event(?: Updated| Reminder| Cancelled)?:\s*(.+?)\s+On\s+\w+\s+(\d{1,2}\s+\w+\s+\d{4})\s+(\d\d:\d\d)\s+until\s+(?:\w+\s+(\d{1,2}\s+\w+(?:\s+\d{4})?)\s+)?(\d\d:\d\d)/i;
const INC=/(\S+)\s+-\s+(\d{2}-\d{4,7})\s+-\s+([^-]+?)\s+-/;
const PRI={Attending:3,Other:2,Declined:1};
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,28);
const kindOf=t=>/duty/i.test(t)?'duty':/train/i.test(t)?'training':/meeting/i.test(t)?'meeting':/maint/i.test(t)?'maintenance':'other';
const KINDS=['training','duty','meeting','maintenance','incident','other'];
const fdt=s=>s?new Date(s).toLocaleString('en-AU',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
const ft=s=>s?new Date(s).toLocaleTimeString('en-AU',{hour:'2-digit',minute:'2-digit'}):'';
export default{id:'attendance',name:'Attendance',icon:'📋',desc:'Check in, events and imports',
 async render(el,ctx){
  const admin=ctx.role==='admin',$=s=>el.querySelector(s);
  let E=[],A=new Map(),M=[],amap={},T='home',cur=null,msg='',parsed=null,plan=null,period=90,term='',me=localStorage.getItem('bh_me')||'',newOpen=false;
  const mem=id=>M.find(m=>m.id===id),tags=a=>a.filter(Boolean).map(x=>`<span class="tag">${esc(x)}</span>`).join('');
  const load=async()=>{el.innerHTML='<p class="m">Loading...</p>';const [e,a,m,al]=await Promise.all([ctx.store.list('events'),ctx.store.list('attendance'),ctx.store.list('members'),ctx.store.get('config','aliases')]);
   E=e.sort((x,y)=>y.start.localeCompare(x.start));A=new Map(a.map(d=>[d.id,d]));M=m.filter(x=>x.status!=='former').sort((x,y)=>x.name.localeCompare(y.name));amap=al?.map||{}};
  const save=d=>ctx.store.put('attendance',d.id,d);
  const mark=async(ev,mid,f)=>{const id=ev.id+'_'+mid,o=A.get(id)||{id,eventId:ev.id,memberId:mid,src:[]},d={...o,...f,src:[...new Set([...(o.src||[]),'app'])]};A.set(id,d);await save(d)};
  const evAtt=ev=>[...A.values()].filter(a=>a.eventId===ev.id);
  const homeV=()=>{const now=Date.now(),lo=now-21*864e5,hi=now+21*864e5,L=E.filter(e=>{const t=new Date(e.start).getTime();return t>=lo&&t<=hi});
   return `<div class="card">${M.length?`<label for="me">Checking in as</label><select id="me"><option value="">Choose your name</option>${M.map(m=>`<option value="${m.id}"${m.id===me?' selected':''}>${esc(m.name)}</option>`).join('')}</select>`:'<p>No members yet. An admin needs to import the roster in Members and skills first.</p>'}</div>
   <p><button data-a="newf">New event</button></p>`+(newOpen?`<div class="card"><label>Event name</label><input id="nt"><div class="row"><div><label>Type</label><select id="nk">${KINDS.map(k=>`<option>${k}</option>`).join('')}</select></div><div><label>Starts</label><input type="datetime-local" id="ns" value="${lt(new Date())}"></div></div><p><button data-a="create">Create</button></p></div>`:'')+
   '<h2>Recent and upcoming</h2>'+(L.map(e=>{const n=evAtt(e);return `<div class="card" data-a="ev" data-id="${e.id}" style="cursor:pointer"><b>${esc(e.title)}</b> ${tags([e.kind,e.src==='activ'?'ACTIV':e.src==='birs'?'BIRS':''])}<br><span class="m">${fdt(e.start)} · ${n.filter(a=>a.in||a.src?.includes('birs')).length} attended, ${n.filter(a=>a.response==='Attending').length} said yes</span></div>`}).join('')||'<div class="card">No events in this window.</div>')};
  const evV=ev=>{const rows=evAtt(ev).map(a=>({a,m:mem(a.memberId)})).filter(x=>x.m).sort((x,y)=>(y.a.in?1:0)-(x.a.in?1:0)||x.m.name.localeCompare(y.m.name)),mine=me&&A.get(ev.id+'_'+me);
   const t=norm(term),pool=M.filter(m=>!A.get(ev.id+'_'+m.id)?.in&&(!t||norm(m.name).includes(t)));
   return `<div class="card"><h2>${esc(ev.title)}</h2><p class="m">${fdt(ev.start)}${ev.end?' to '+ft(ev.end):''} ${tags([ev.kind])}</p>`+(me?(!mine?.in?`<button data-a="in" data-id="${me}">Check me in</button>`:!mine.out?`<p>You checked in at ${ft(mine.in)}.</p><button data-a="out" data-id="${me}">Check me out</button>`:`<p>You were here ${ft(mine.in)} to ${ft(mine.out)}.</p>`):'<p class="m">Choose your name on the Attendance home page to check yourself in.</p>')+'</div>'+
   `<div class="card"><b>On the list (${rows.length})</b>`+(rows.map(({a,m})=>`<p>${esc(m.name)} ${tags([a.in?'in '+ft(a.in):'',a.out?'out '+ft(a.out):'',a.response,a.mode,a.cl?'crew leader':'',a.c1?'code 1':'',a.c3?'code 3':'',a.caba?'BA':''])}${a.in&&!a.out?` <button class="g" data-a="out" data-id="${m.id}">Out</button>`:''}</p>`).join('')||'<p class="m">Nobody yet.</p>')+'</div>'+
   `<div class="card"><b>Add people</b><input id="as" placeholder="Search" value="${esc(term)}"><div id="pl">${pool.slice(0,40).map(m=>`<label style="font-weight:400"><input type="checkbox" class="pk" value="${m.id}"> ${esc(m.name)}</label>`).join('')}</div><p><button data-a="addp">Check in selected</button></p></div>`+(admin?`<p><button class="g" data-a="delev">Delete this event</button></p>`:'')};
  const repV=()=>{const now=Date.now(),lo=now-period*864e5,r=new Map();
   E.filter(e=>{const t=new Date(e.start).getTime();return t>=lo&&t<=now}).forEach(e=>evAtt(e).forEach(a=>{const m=mem(a.memberId);if(!m)return;const o=r.get(m.id)||{m,tr:0,du:0,inc:0,ot:0,yes:0,c1:0,c3:0,cl:0};
    if(a.response==='Attending')o.yes++;if(a.in||a.src?.includes('birs')){if(e.kind==='incident')o.inc++;else if(e.kind==='training')o.tr++;else if(e.kind==='duty')o.du++;else o.ot++}
    if(a.c1)o.c1++;if(a.c3)o.c3++;if(a.cl)o.cl++;r.set(m.id,o)}));
   return `<label>Period</label><select id="pd">${[30,90,365].map(d=>`<option value="${d}"${d===period?' selected':''}>Last ${d} days</option>`).join('')}</select><p class="m">Attended means checked in here, or recorded in BIRS. "Said yes" is from ACTIV and is availability only. BIRS and ACTIV incidents are separate events, so incident counts include BIRS and any ACTIV-only ones.</p><div class="sc"><table><thead><tr><th>Name</th><th>Training</th><th>Duty</th><th>Incidents</th><th>Other</th><th>Said yes</th><th>Code 1</th><th>Code 3</th><th>Crew leader</th></tr></thead><tbody>`+
   ([...r.values()].sort((a,b)=>b.tr+b.du+b.inc+b.ot-a.tr-a.du-a.inc-a.ot).map(o=>`<tr><td>${esc(o.m.name)}</td><td>${o.tr}</td><td>${o.du}</td><td>${o.inc}</td><td>${o.ot}</td><td>${o.yes}</td><td>${o.c1}</td><td>${o.c3}</td><td>${o.cl}</td></tr>`).join('')||'<tr><td colspan="9" class="m">Nothing recorded in this period.</td></tr>')+'</tbody></table></div>'};
  const sugg=name=>{const t=norm(name).split(' '),sub=(x,y)=>x.length>1&&x.every(w=>y.includes(w));return M.filter(m=>{const u=norm(m.name.replace(/\([^)]*\)/g,'')).split(' '),l=norm(m.legal||'').split(' ');return sub(t,u)||sub(u,t)||sub(t,l)||sub(l,t)||(u[u.length-1]===t[t.length-1]&&u[0][0]===t[0][0])}).slice(0,6).map(m=>m.id)};
  const buildPlan=()=>{const byR=new Map(M.map(m=>[m.rfsId,m])),idx=new Map(),pre=($('#pfx')?.value||'55,56').split(',').map(s=>s.trim()).filter(Boolean),evs=new Map(),rows=new Map(),un=new Map();let ign=0;
   M.forEach(m=>(m.aliases||[]).forEach(a=>{if(!idx.has(a))idx.set(a,new Set());idx.get(a).add(m.id)}));
   const nameId=n=>{const k='n:'+norm(n);if(amap[k])return amap[k];const s=idx.get(norm(n));if(s&&s.size===1)return[...s][0];if(!un.has(k))un.set(k,{key:k,label:n,sugg:sugg(n)});return null};
   const birsId=p=>{const k='b:'+p.raw;if(amap[k])return amap[k];let r=p.raw.length>=8?p.raw:null;if(!r){const n=p.raw.padStart(6,'0'),c=pre.map(x=>x+n).filter(x=>byR.has(x));r=c.length===1?c[0]:null}if(r&&byR.has(r))return byR.get(r).id;if(!un.has(k))un.set(k,{key:k,label:`${p.last}, ${p.first} (${p.raw})`,sugg:sugg(p.first+' '+p.last)});return null};
   const add=(eid,mid,f)=>{const id=eid+'_'+mid,o=rows.get(id)||A.get(id)||{id,eventId:eid,memberId:mid,src:[]};if(f.response&&o.response&&PRI[o.response]>=PRI[f.response])delete f.response;const {s,...rest}=f;rows.set(id,{...o,...rest,src:[...new Set([...(o.src||[]),s])]})};
   parsed.activ.forEach(r=>{let ev=null;const m=r.content.match(EV);
    if(m){if(/cancel/i.test(r.content))return;const s=dtp(m[2],m[3]),e0=dtp(m[4]||m[2],m[5],s.getFullYear()),e=e0<=s?new Date(e0.getTime()+864e5):e0;ev={id:`ae-${lt(s).replace(/\D/g,'')}-${slug(m[1])}`,title:m[1].trim(),kind:kindOf(m[1]),start:lt(s),end:lt(e),src:'activ'}}
    else{const n=r.content.match(INC);if(n&&r.date)ev={id:'ai-'+n[2],title:n[3].trim()+' ('+n[2]+')',kind:'incident',start:lt(r.date),ref:n[2],src:'activ'}}
    if(!ev){ign++;return}evs.set(ev.id,ev);if(!PRI[r.att])return;const mid=nameId(r.user);if(mid&&mid!=='X')add(ev.id,mid,{s:'activ',response:r.att})});
   parsed.birs.forEach(r=>{const id='bi-'+r.inc;evs.set(id,{id,title:r.type||'Incident',kind:'incident',start:lt(r.date),ref:r.inc,src:'birs'});const mid=birsId(r.p);if(mid&&mid!=='X')add(id,mid,{s:'birs',mode:r.mode,prim:r.prim,c1:r.c1,c3:r.c3,cl:r.cl,caba:r.caba,inj:r.inj})});
   plan={newEv:[...evs.values()].filter(e=>!E.some(x=>x.id===e.id)),rows:[...rows.values()].filter(d=>JSON.stringify(d)!==JSON.stringify(A.get(d.id))),un:[...un.values()],ign,total:evs.size}};
  const impV=()=>!admin?'<div class="card">Only admins can import.</div>':`<p class="m">Choose ACTIV and/or BIRS personnel activity reports (.xlsx or .csv). BIRS short IDs are padded and tried with these prefixes:</p><input id="pfx" value="55,56" size="10"> <input type="file" id="fi" multiple accept=".xlsx,.xls,.csv"><p class="err">${esc(msg)}</p>`+(plan?`<div class="card"><b>Ready to import</b><p>${plan.newEv.length} new events (${plan.total} found), ${plan.rows.length} attendance records to add or update. ACTIV "no response" rows are skipped.</p>`+(plan.un.length?`<p><b>${plan.un.length} people to match</b></p>`+plan.un.map(u=>`<p>${esc(u.label)}<br><select data-u="${esc(u.key)}"><option value="">Not matched yet</option>${u.sugg.map(id=>`<option value="${id}">${esc(mem(id).name)}</option>`).join('')}<option value="X">Visitor or former: skip</option></select></p>`).join(''):'<p class="m">Everyone matched.</p>')+`<button data-a="apply">Apply import</button></div>`:'')};
  const draw=()=>{ctx.setBack(cur?()=>{cur=null;term='';draw()}:T!=='home'?()=>{T='home';draw()}:null);el.oninput=el.onchange=el.onclick=null;
   el.innerHTML=`<div class="row" style="margin-bottom:8px">${[['home','Events'],['rep','Reports'],...(admin?[['imp','Import']]:[])].map(([k,l])=>`<button class="${T===k&&!cur?'':'g'}" data-a="tab" data-id="${k}">${l}</button>`).join('')}</div>`+(cur?evV(cur):T==='home'?homeV():T==='rep'?repV():impV());
   el.oninput=e=>{if(e.target.id==='as'){term=e.target.value;const t=norm(term);$('#pl').innerHTML=M.filter(m=>!A.get(cur.id+'_'+m.id)?.in&&(!t||norm(m.name).includes(t))).slice(0,40).map(m=>`<label style="font-weight:400"><input type="checkbox" class="pk" value="${m.id}"> ${esc(m.name)}</label>`).join('')}};
   el.onchange=async e=>{const t=e.target;
    if(t.id==='me'){me=t.value;localStorage.setItem('bh_me',me)}
    if(t.id==='pd'){period=+t.value;draw()}
    if(t.id==='fi'){msg='';plan=null;parsed={activ:[],birs:[]};try{for(const f of t.files){const R=await readFile(f),d=detectAtt(R);if(!d)msg+=f.name+' not recognised. ';else if(d.k==='activ')parsed.activ.push(...parseActiv(R,d.h));else if(d.k==='birsCsv')parsed.birs.push(...parseBirsCsv(R,d.h));else parsed.birs.push(...parseBirsX(R))}}catch(x){msg=x.message}
     if(parsed.activ.length||parsed.birs.length)buildPlan();else if(!msg)msg='No usable rows found.';draw()}
    if(t.dataset.u!==undefined){if(t.value)amap[t.dataset.u]=t.value;else delete amap[t.dataset.u];buildPlan();draw()}};
   el.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;if(b.tagName==='A')e.preventDefault();
    if(a==='tab'){T=id;cur=null;return draw()}
    if(a==='ev'){cur=E.find(x=>x.id===id);term='';return draw()}
    if(a==='newf'){newOpen=!newOpen;return draw()}
    if(a==='create'){const t=$('#nt').value.trim();if(!t)return;const s=$('#ns').value||lt(new Date()),ev={id:'ev-'+uid(),title:t,kind:$('#nk').value,start:s,src:'app'};await ctx.store.put('events',ev.id,ev);E.unshift(ev);E.sort((x,y)=>y.start.localeCompare(x.start));newOpen=false;cur=ev;return draw()}
    if(a==='in'||a==='out'){b.disabled=true;await mark(cur,id,a==='in'?{in:lt(new Date())}:{out:lt(new Date())});return draw()}
    if(a==='addp'){const ids=[...el.querySelectorAll('.pk:checked')].map(x=>x.value);b.disabled=true;for(const m of ids)await mark(cur,m,{in:lt(new Date())});return draw()}
    if(a==='delev'&&confirm('Delete this event and its attendance records?')){for(const d of evAtt(cur)){await ctx.store.delete('attendance',d.id);A.delete(d.id)}await ctx.store.delete('events',cur.id);E=E.filter(x=>x.id!==cur.id);cur=null;return draw()}
    if(a==='apply'){b.disabled=true;b.textContent='Saving...';try{await ctx.store.putMany('events',plan.newEv);await ctx.store.putMany('attendance',plan.rows);await ctx.store.put('config','aliases',{id:'aliases',map:amap});plan=null;parsed=null;msg='';T='home';await load()}catch(x){msg=x.message}draw()}}};
  await load();draw()}};
