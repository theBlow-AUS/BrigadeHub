import {esc} from '../js/util.js';
import {ensureSeeded,blank,uid,roleEmails,roleLabel} from '../js/checklists.js';
import {runCheck} from '../js/runner.js';
import {editChecklist} from '../js/builder.js';
export default {id:'truck-checks',name:'Truck checks',icon:'🚒',desc:'Checklists, checks and defects',
 async render(el,ctx){
  const admin=ctx.role==='admin',clear=()=>{el.oninput=el.onchange=el.onclick=null},fd=s=>new Date(s).toLocaleDateString('en-AU',{day:'2-digit',month:'short',year:'numeric'});
  const edit=(cl,exists)=>{clear();editChecklist(el,ctx,cl,{onCancel:home,
   onSave:async c=>{const ex=await ctx.store.get('checklists',c.id);c.version=(ex?.version||0)+1;await ctx.store.put('checklists',c.id,c);home()},
   onPreview:c=>runCheck(el,ctx,c,{preview:true,onBack:()=>edit(c,exists)})})};
  const defects=async()=>{clear();const all=(await ctx.store.list('defects')).sort((a,b)=>b.openedAt.localeCompare(a.openedAt)),op=all.filter(d=>d.status!=='resolved'),done=all.filter(d=>d.status==='resolved');
   const card=d=>{const em=roleEmails(ctx,d.notify||[]),body=`${d.callsign}: ${d.item}\n${d.reason}\nPage: ${d.p}${d.s?', '+d.s:''}\nReported by ${d.openedBy||'unknown'} on ${fd(d.openedAt)}`;
    return `<div class="card bad"><b>${esc(d.callsign)}</b>: ${esc(d.item)}${d.critical?' <span class="tag">critical</span>':''}<br>${esc(d.reason)}<br><span class="m">${esc(d.p)}${d.s?', '+esc(d.s):''}. Opened ${fd(d.openedAt)} by ${esc(d.openedBy||'unknown')}. Notify: ${(d.notify||[]).map(r=>esc(roleLabel(ctx,r))).join(', ')||'nobody set'}.</span><br><span class="tag">${esc(d.status)}</span> ${d.status==='open'?`<button class="g" data-a="ack" data-id="${d.id}">Acknowledge</button> `:''}<button class="g" data-a="res" data-id="${d.id}">Resolve</button> ${em.length?`<a class="btn" style="text-decoration:none;display:inline-block" href="mailto:${em.map(encodeURIComponent).join(',')}?subject=${encodeURIComponent('Defect: '+d.callsign+' '+d.item)}&body=${encodeURIComponent(body)}">Email</a>`:''}</div>`};
   el.innerHTML=`<a class="back" href="#" data-a="home">Back</a><h2>Defects</h2>`+(op.map(card).join('')||'<div class="card">No open defects.</div>')+(done.length?`<details><summary>${done.length} resolved</summary>`+done.map(d=>`<div class="card m">${esc(d.callsign)}: ${esc(d.item)} (${esc(d.resolution||'resolved')})</div>`).join('')+'</details>':'');
   el.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;e.preventDefault();const a=b.dataset.a;if(a==='home')return home();
    const d=await ctx.store.get('defects',b.dataset.id);if(a==='ack')d.status='acknowledged';if(a==='res'){const r=prompt('How was it resolved, and by whom?');if(r===null)return;d.status='resolved';d.resolution=r;d.resolvedAt=new Date().toISOString()}
    d.history.push({s:d.status,at:new Date().toISOString()});await ctx.store.put('defects',d.id,d);defects()}};
  const home=async()=>{clear();el.innerHTML='<p class="m">Loading...</p>';const [cls,dl,ck]=await Promise.all([ensureSeeded(ctx),ctx.store.list('defects'),ctx.store.list('checks',{slim:true})]),nd=dl.filter(d=>d.status!=='resolved').length,rec=ck.sort((a,b)=>b._at.localeCompare(a._at)).slice(0,5);
   const apps=[...new Set([...(ctx.cfg.appliances||[]).map(a=>a.callsign),...cls.map(c=>c.applianceCallsign)])];
   el.innerHTML=`<p><button class="g" data-a="defects">Defects (${nd} open)</button></p>`+(apps.map(cs=>`<div class="card"><b>${esc(cs)}</b>`+cls.filter(c=>c.applianceCallsign===cs).map(c=>`<p>${esc(c.name)} <span class="tag">${esc(c.frequency)}</span><span class="tag">v${c.version}</span><br><button data-a="run" data-id="${c.id}">Run check</button>${admin?` <button class="g" data-a="edit" data-id="${c.id}">Edit</button> <button class="g" data-a="copy" data-id="${c.id}">Copy</button> <button class="g" data-a="del" data-id="${c.id}">Delete</button>`:''}</p>`).join('')+(admin?`<button class="g" data-a="new" data-cs="${esc(cs)}">New checklist</button>`:'')+'</div>').join('')||'<div class="card">No appliances yet. An admin can add them by re-running setup from Settings.</div>')+
   (rec.length?'<h2>Recent checks</h2>'+rec.map(r=>`<div class="card">${esc(r.applianceCallsign)}: ${esc(r.checklistName)}<br><span class="m">${fd(r._at)} by ${esc(r.signoffs?.checker||'')}. ${r.defectCount} defect(s).</span></div>`).join(''):'')+
   (admin?`<div class="card"><b>Backup and share</b><p class="m">Copy all checklists out, or paste some in from another brigade.</p><button class="g" data-a="exp">Export</button> <button class="g" data-a="imp">Import</button><div id="bk"></div></div>`:'');
   el.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;e.preventDefault();const a=b.dataset.a,id=b.dataset.id,cl=cls.find(c=>c.id===id);
    if(a==='defects')return defects();
    if(a==='run')return runCheck(el,ctx,cl,{onBack:home,onDone:n=>{alert(n?n+' defect(s) logged.':'Check saved. No defects.');home()}});
    if(a==='edit')return edit(cl,true);if(a==='new')return edit(blank(b.dataset.cs),false);
    if(a==='copy'){const c=structuredClone(cl);c.id=uid();c.name+=' (copy)';c.version=0;return edit(c,false)}
    if(a==='del'&&confirm('Delete this checklist? Past checks are kept.')){await ctx.store.delete('checklists',id);return home()}
    if(a==='exp')el.querySelector('#bk').innerHTML=`<textarea rows="8" readonly>${esc(JSON.stringify(cls,null,1))}</textarea>`;
    if(a==='imp')el.querySelector('#bk').innerHTML='<textarea id="it" rows="6" placeholder="Paste exported checklists"></textarea><p><button data-a="imp2">Import</button></p>';
    if(a==='imp2'){try{const L=JSON.parse(el.querySelector('#it').value);for(const c of L){c.id=uid();c.version=1;await ctx.store.put('checklists',c.id,c)}home()}catch(_){alert('That is not valid exported checklist data.')}}}};
  home()}};
