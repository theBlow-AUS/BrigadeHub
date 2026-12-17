import {esc} from './util.js';
import {uid,roleLabel} from './checklists.js';
// Fill in a checklist. opt: {preview, onBack(), onDone()}. Saves a snapshot of the checklist with the results,
// so later edits never change past checks. Anything not OK becomes a defect for the roles set on the checklist.
export function runCheck(el,ctx,cl,opt={}){
 el.oninput=el.onchange=null;
 ctx.setBack(opt.preview?opt.onBack:()=>{if(confirm('Leave this check? Nothing has been saved yet.'))opt.onBack()});
 const tag=i=>[i.type==='level'&&i.threshold?'level: '+esc(i.threshold):'',i.type==='test'?'test':'',i.type==='reading'&&i.target?'target '+i.target+esc(i.unit||''):'',i.critical?'critical':'',i.optional?'optional':'',i.roleOnly?esc(i.roleOnly)+' only':''].filter(Boolean).map(t=>`<span class="tag">${t}</span>`).join('');
 const inp=i=>{const k=i.id;
  if(i.type==='qty')return `<input type="number" min="0" inputmode="numeric" data-i="${k}" placeholder="in place" style="width:100px"> <span class="m">of ${i.qty??'?'}</span>`;
  if(i.type==='reading')return `<input type="number" step="any" inputmode="decimal" data-i="${k}" placeholder="${esc(i.unit||'reading')}" style="width:120px">`;
  if(i.type==='expiry')return `<input type="date" data-i="${k}" style="width:auto">`;
  if(i.type==='text')return `<input data-i="${k}">`;
  return `<label style="display:inline"><input type="checkbox" data-i="${k}"> OK</label>`};
 const roles=['checker',...(cl.signoffs||[]).filter(x=>x!=='checker')];
 el.innerHTML=`<div class="run"><h2>${esc(cl.applianceCallsign)}: ${esc(cl.name)}</h2>${opt.preview?'<p class="tag">Preview only. Nothing is saved.</p>':''}
 <form id="rf">`+(cl.gate||[]).map(q=>`<div class="card"><b>${esc(q.q)}</b><div><label style="display:inline;font-weight:400"><input type="radio" name="g_${q.id}" value="no"> No</label> &nbsp; <label style="display:inline;font-weight:400"><input type="radio" name="g_${q.id}" value="yes"> Yes</label></div><input data-gc="${q.id}" placeholder="If yes, say what and where"></div>`).join('')+
 cl.pages.map(p=>`<h2>${esc(p.title)}</h2>`+p.sections.map(s=>`<div class="card sec"><h3>${esc(s.title)}</h3>${s.note?`<p class="m">${esc(s.note)}</p>`:''}<ul>`+s.items.filter(i=>i.label).map(i=>`<li><span>${esc(i.label)}</span> ${tag(i)}<div>${inp(i)}</div><details><summary class="m">note</summary><input data-n="${i.id}"></details></li>`).join('')+'</ul></div>').join('')).join('')+
 `<div class="card"><label>Notes on this check</label><textarea id="on" rows="2"></textarea>`+roles.map(r=>`<label>${r==='checker'?'Checked by':esc(roleLabel(ctx,r))+' (name)'}</label><input data-so="${r}"${r==='checker'?' required':''}>`).join('')+`<p class="err" id="re"></p></div><button>${opt.preview?'Close preview':'Submit check'}</button></form></div>`;
 el.onclick=e=>{if(e.target.closest('[data-a=back]')){e.preventDefault();opt.onBack&&opt.onBack()}};
 el.querySelector('#rf').onsubmit=async e=>{e.preventDefault();if(opt.preview)return opt.onBack&&opt.onBack();
  const q=s=>el.querySelector(s),res={},defects=[],gate={},err=m=>{q('#re').textContent=m};
  for(const g of cl.gate||[]){const r=q(`input[name="g_${g.id}"]:checked`);if(!r)return err('Please answer every question at the top.');const c=q(`[data-gc="${g.id}"]`).value.trim();
   if(r.value==='yes'){if(!c)return err('Please add a comment for each Yes answer.');defects.push({p:'Completion questions',s:'',item:g.q,reason:c,notify:g.onYes?.notify?.length?g.onYes.notify:cl.escalation.onDefect})}gate[g.id]={a:r.value,c}}
  cl.pages.forEach(p=>p.sections.forEach(s=>s.items.filter(i=>i.label).forEach(i=>{const x=q(`[data-i="${i.id}"]`),note=q(`[data-n="${i.id}"]`).value.trim();let v,bad='';
   if(i.type==='qty'){v=x.value;if(v==='')bad='Not counted';else if(+v<(i.qty||0))bad=`Only ${v} of ${i.qty}`}
   else if(i.type==='expiry'){v=x.value;if(v&&new Date(v)<new Date())bad='Expired '+v;else if(!v&&!i.optional)bad='Expiry not recorded'}
   else if(i.type==='reading'||i.type==='text')v=x.value;
   else{v=x.checked;if(!v&&!i.optional)bad='Not confirmed'}
   res[i.id]={v,note};if(bad)defects.push({p:p.title,s:s.title,item:i.label,reason:bad+(note?'. '+note:''),critical:!!i.critical,notify:cl.escalation.onDefect})})));
  const so={};el.querySelectorAll('[data-so]').forEach(x=>so[x.dataset.so]=x.value.trim());
  if(defects.length&&!confirm(defects.length+' item(s) will be logged as defects and the people responsible notified. Continue?'))return;
  const at=new Date().toISOString();
  await ctx.store.append('checks',{checklistId:cl.id,applianceCallsign:cl.applianceCallsign,checklistName:cl.name,version:cl.version,snapshot:cl,results:res,gate,signoffs:so,notes:q('#on').value.trim(),defectCount:defects.length});
  for(const d of defects){const id=uid();await ctx.store.put('defects',id,{id,callsign:cl.applianceCallsign,checklist:cl.name,...d,status:'open',openedAt:at,openedBy:so.checker,history:[]})}
  opt.onDone&&opt.onDone(defects.length)}}
