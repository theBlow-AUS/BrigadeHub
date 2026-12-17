import {esc} from '../js/util.js';
import {uid} from '../js/checklists.js';
import {readFile,detect,parseMem,parseQual,variants,norm} from '../js/importers.js';
const DEF='Crew Leader = ^CL[WVS]\\d\\d$\nAdvanced Firefighter = ^AF\\d\\d$\nBA Operator = ^BAO\\d\\d$\nStructural Firefighter = ^SFF\\d\\d$\nRural Fire Driving = ^RFD\\d\\d$\nFirst Aid = ^FAA\\d\\d$|^HLTAID011$\nChainsaw = Trim and Cut Felled Trees';
const fd=s=>s?new Date(s).toLocaleDateString('en-AU',{day:'2-digit',month:'short',year:'numeric'}):'';
const live=q=>(!q.vf||new Date(q.vf)<=new Date())&&(!q.vt||new Date(q.vt)>new Date());
const real=q=>q.vt&&new Date(q.vt).getFullYear()<9000;
export default{id:'members',name:'Members and skills',icon:'👥',desc:'Roster, qualifications and expiry',
 async render(el,ctx){
  const admin=ctx.role==='admin';let T='roster',M=[],Q=new Map(),rules=[],text=DEF,term='',sel=null,plan=null,msg='';
  const load=async()=>{el.innerHTML='<p class="m">Loading...</p>';const [m,q,s]=await Promise.all([ctx.store.list('members'),ctx.store.list('quals'),ctx.store.get('config','skills')]);
   M=m.sort((a,b)=>a.name.localeCompare(b.name));Q=new Map(q.map(d=>[d.id,d.items]));text=s?.text||DEF;
   rules=text.split('\n').map(l=>{const i=l.indexOf('=');if(i<0)return null;try{return{n:l.slice(0,i).trim(),re:new RegExp(l.slice(i+1).trim(),'i')}}catch(e){return null}}).filter(Boolean)};
  const skills=m=>{const o=new Set();(Q.get(m.id)||[]).filter(live).forEach(q=>rules.forEach(r=>{if(r.re.test(q.ab)||r.re.test(q.n))o.add(r.n)}));return[...o]};
  const tags=a=>a.map(x=>`<span class="tag">${esc(x)}</span>`).join('');
  const list=()=>{const t=norm(term),f=M.filter(m=>!t||norm(m.name+' '+m.legal).includes(t)||m.rfsId.includes(term.trim()));
   return f.map(m=>`<div class="card" data-m="${m.id}" style="cursor:pointer"><b>${esc(m.name)}</b> <span class="m">${esc(m.rfsId)}${m.rank?' · '+esc(m.rank):''}</span>${m.status==='former'?'<span class="tag">former</span>':''}<br>${tags(skills(m))}</div>`).join('')||'<p class="m">No people yet. An admin can import the membership list and the qualifications export.</p>'};
  const detail=m=>{const qs=(Q.get(m.id)||[]).slice().sort((a,b)=>(b.vf||'').localeCompare(a.vf||''));
   return `<div class="card"><h2>${esc(m.name)}</h2><p><b>${esc(m.rfsId||'No ID yet')}</b>${m.legal&&m.legal!==m.name?' · legal name: '+esc(m.legal):''}${m.rank?' · '+esc(m.rank):''}</p><p>${tags(m.roles||[])}</p><p><b>Skills now:</b> ${tags(skills(m))||'<span class="m">none matched</span>'}</p>`+
   (admin?`<label>Display name</label><input id="en" value="${esc(m.name)}"><label>Status</label><select id="es"><option value="active"${m.status!=='former'?' selected':''}>Active</option><option value="former"${m.status==='former'?' selected':''}>Former</option></select><p><button data-a="save" data-id="${m.id}">Save</button></p>`:'')+`</div><details><summary>${qs.length} qualification records</summary>`+qs.map(q=>`<div class="m">${esc(q.ab)} ${esc(q.n)}${real(q)?' <span class="tag">'+(live(q)?'expires ':'ended ')+fd(q.vt)+'</span>':''}</div>`).join('')+'</details>'};
  const expiring=()=>{const now=new Date(),o=[];M.forEach(m=>(Q.get(m.id)||[]).forEach(q=>{if(real(q)){const d=Math.ceil((new Date(q.vt)-now)/864e5);if(d<=90&&d>=-30)o.push({m,q,d})}}));o.sort((a,b)=>a.d-b.d);
   return '<p class="m">Qualifications ending within 90 days, or in the last 30 days. Records with no end date never appear here.</p>'+(o.map(x=>`<div class="card" data-m="${x.m.id}" style="cursor:pointer"><b>${esc(x.m.name)}</b>: ${esc(x.q.n)}<br><span class="${x.d<0?'err':x.d<30?'m':''}">${x.d<0?'Ended '+(-x.d)+' days ago':x.d+' days left'} (${fd(x.q.vt)})</span></div>`).join('')||'<div class="card">Nothing expiring soon.</div>')};
  const importV=()=>!admin?'<div class="card">Only admins can import.</div>':`<p class="m">Choose the membership list and/or the qualifications export (.xlsx). They are read in your browser. Only ID, names, rank, positions and qualification codes and dates are kept; emails and phone numbers are ignored.</p><input type="file" id="fi" multiple accept=".xlsx,.xls,.csv"><p class="err">${esc(msg)}</p>`+(plan?`<div class="card"><b>Ready to import</b><p>${plan.n} new, ${plan.u} changed, ${plan.same} unchanged.${plan.q?' Qualifications for '+plan.q+' people.':''}</p>${plan.absent.length?`<p class="m">${plan.absent.length} existing people are not in these files and will be left as they are: ${esc(plan.absent.slice(0,8).join(', '))}${plan.absent.length>8?'...':''}</p>`:''}${plan.skipped.length?`<p class="err">Not recognised: ${esc(plan.skipped.join(', '))}</p>`:''}<button data-a="apply">Apply import</button></div>`:'');
  const skillsV=()=>`<p class="m">One rule per line: skill name, an equals sign, then a pattern matched against the qualification code or name. Only currently valid qualifications count.</p><textarea id="rt" rows="9" ${admin?'':'readonly'}>${esc(text)}</textarea>${admin?'<p><button data-a="rules">Save rules</button></p>':''}`;
  const view=()=>({roster:`<input id="s" placeholder="Search name or ID" value="${esc(term)}"><div id="l">${list()}</div>`,expiring:expiring(),import:importV(),skills:skillsV()}[T]);
  const buildPlan=(mem,qual,skipped)=>{const by=new Map(M.map(m=>[m.rfsId,m])),mb=new Map((mem||[]).map(x=>[x.rfsId,x])),lg=new Map();(qual||[]).forEach(x=>lg.set(x.rfsId,x.legal));
   const ids=new Set([...mb.keys(),...lg.keys()]),puts=[],qd=new Map();let n=0,u=0,same=0;
   ids.forEach(r=>{const o=by.get(r),ml=mb.get(r),l=lg.get(r)||o?.legal||'';
    const m={id:o?.id||uid(),rfsId:r,name:o?.locked?o.name:(ml?.name||o?.name||l),legal:l,rank:ml?ml.rank:(o?.rank||''),roles:ml?ml.roles:(o?.roles||[]),status:o?.status||'active',locked:o?.locked||false};
    m.aliases=[...new Set([...variants(m.name),l].map(norm).filter(Boolean))];
    if(!o)n++;else if(JSON.stringify({...o,id:0})!==JSON.stringify({...m,id:0}))u++;else same++;puts.push(m)});
   (qual||[]).forEach(x=>{const m=puts.find(p=>p.rfsId===x.rfsId);if(!qd.has(m.id))qd.set(m.id,{id:m.id,memberId:m.id,items:[]});qd.get(m.id).items.push({q:x.q,t:x.t,ab:x.ab,n:x.n,vf:x.vf,vt:x.vt})});
   const absent=M.filter(m=>m.status!=='former'&&!ids.has(m.rfsId)).map(m=>m.name);
   return{puts:puts.filter(m=>{const o=by.get(m.rfsId);return !o||JSON.stringify({...o,id:0})!==JSON.stringify({...m,id:0})}),qd:[...qd.values()],n,u,same,q:qd.size,absent,skipped}};
  const draw=()=>{ctx.setBack(sel?()=>{sel=null;draw()}:T!=='roster'?()=>{T='roster';draw()}:null);el.oninput=el.onchange=el.onclick=null;
   el.innerHTML=`<div class="row" style="margin-bottom:8px">`+[['roster','Roster'],['expiring','Expiring'],...(admin?[['import','Import']]:[]),['skills','Skills']].map(([k,l])=>`<button class="${T===k?'':'g'}" data-t="${k}">${l}</button>`).join('')+`</div><div id="v">${sel?detail(sel):view()}</div>`;
   el.oninput=e=>{if(e.target.id==='s'){term=e.target.value;el.querySelector('#l').innerHTML=list()}};
   el.onchange=async e=>{if(e.target.id!=='fi')return;msg='';plan=null;let mem=null,qual=null;const sk=[];
    try{for(const f of e.target.files){const R=await readFile(f),d=detect(R);if(!d)sk.push(f.name);else if(d.k==='mem')mem=parseMem(R,d.h);else qual=parseQual(R,d.h)}}catch(x){msg=x.message}
    if(mem||qual)plan=buildPlan(mem,qual,sk);else if(!msg)msg='None of those files were recognised.';draw()};
   el.onclick=async e=>{const b=e.target.closest('[data-t],[data-m],[data-a]');if(!b)return;e.preventDefault();
    if(b.dataset.t){T=b.dataset.t;sel=null;return draw()}
    if(b.dataset.m){sel=M.find(m=>m.id===b.dataset.m);return draw()}
    const a=b.dataset.a;
    if(a==='list'){sel=null;return draw()}
    if(a==='save'){const m=M.find(x=>x.id===b.dataset.id),nn=el.querySelector('#en').value.trim();if(nn){m.name=nn;m.locked=true;m.aliases=[...new Set([...variants(nn),m.legal].map(norm).filter(Boolean))]}m.status=el.querySelector('#es').value;await ctx.store.put('members',m.id,m);sel=null;return draw()}
    if(a==='rules'){text=el.querySelector('#rt').value;await ctx.store.put('config','skills',{id:'skills',text});await load();return draw()}
    if(a==='apply'){b.disabled=true;b.textContent='Saving...';try{await ctx.store.putMany('members',plan.puts);await ctx.store.putMany('quals',plan.qd);plan=null;msg='';T='roster';await load()}catch(x){msg=x.message;plan=null}draw()}}};
  await load();draw()}};
