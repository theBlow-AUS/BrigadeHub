import {esc} from './util.js';
import {uid,TYPES,parseLine} from './checklists.js';
// Checklist editor: pages > sections (custom headers) > items. opt: {onSave(cl), onCancel(), onPreview(cl)}
export function editChecklist(el,ctx,cl,opt){
 ctx.setBack(()=>{if(confirm('Discard your changes?'))opt.onCancel()});
 const ed=structuredClone(cl);ed.escalation=ed.escalation||{onDefect:[]};ed.signoffs=ed.signoffs||[];ed.gate=ed.gate||[];const open={};
 const setp=(path,v)=>{const k=path.split('.'),l=k.pop();k.reduce((o,x)=>o[x],ed)[l]=v};
 const mv=(a,i,d)=>{const j=i+d;if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]]};
 const btn=(a,p,s,n,t,c='g')=>`<button type="button" class="${c}" data-a="${a}" data-p="${p}" data-s="${s}" data-n="${n}">${t}</button>`;
 const row=(i,p,s,n)=>{const f=k=>`data-f="pages.${p}.sections.${s}.items.${n}.${k}"`,t=i.type||'tick';
  return `<div class="card" style="margin:6px 0"><div class="row"><input ${f('label')} value="${esc(i.label)}" placeholder="Descriptor" aria-label="Item descriptor" style="flex:3 1 200px"><select ${f('type')} aria-label="Type" style="flex:1">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}"${t===k?' selected':''}>${v}</option>`).join('')}</select></div><div class="row">`+
  (t==='qty'?`<input type="number" min="0" ${f('qty')} value="${i.qty??''}" placeholder="Expected qty">`:'')+(t==='level'?`<input ${f('threshold')} value="${esc(i.threshold)}" placeholder="Required level, e.g. full">`:'')+(t==='reading'?`<input ${f('unit')} value="${esc(i.unit)}" placeholder="Unit"><input type="number" step="any" ${f('target')} value="${i.target??''}" placeholder="Target">`:'')+
  `<label style="font-weight:400;flex:0 0 auto"><input type="checkbox" ${f('critical')}${i.critical?' checked':''}> Critical</label><label style="font-weight:400;flex:0 0 auto"><input type="checkbox" ${f('optional')}${i.optional?' checked':''}> Optional</label><span style="flex:0 0 auto">${btn('iup',p,s,n,'↑')} ${btn('idn',p,s,n,'↓')} ${btn('idel',p,s,n,'✕')}</span></div></div>`};
 const draw=()=>{const C=ctx.cfg,roles=C.roles||[];
  el.innerHTML=`<h2>${cl.version?'Edit':'New'} checklist</h2>
  <div class="card"><label>Checklist name</label><input data-f="name" value="${esc(ed.name)}">
  <div class="row"><div><label>Appliance</label><select data-f="applianceCallsign">${(C.appliances||[]).map(a=>`<option value="${esc(a.callsign)}"${a.callsign===ed.applianceCallsign?' selected':''}>${esc(a.callsign)}</option>`).join('')}</select></div>
  <div><label>How often</label><select data-f="frequency">${['each check','daily','weekly','monthly','after use'].map(f=>`<option${f===ed.frequency?' selected':''}>${f}</option>`).join('')}</select></div></div>
  <label style="font-weight:400"><input type="checkbox" data-f="handover"${ed.handover?' checked':''}> Handover: signed by the incoming crew</label>
  <label>Defects notify</label>${roles.map(r=>`<label style="font-weight:400"><input type="checkbox" data-r="esc" value="${r.id}"${ed.escalation.onDefect.includes(r.id)?' checked':''}> ${esc(r.label)}</label>`).join('')}
  <label>Extra sign-offs (the person checking always signs)</label>${roles.map(r=>`<label style="font-weight:400"><input type="checkbox" data-r="so" value="${r.id}"${ed.signoffs.includes(r.id)?' checked':''}> ${esc(r.label)}</label>`).join('')}
  <label>Completion questions, one per line (optional). A Yes needs a comment and notifies the same people.</label><textarea data-gate rows="3">${esc(ed.gate.map(q=>q.q).join('\n'))}</textarea></div>`+
  ed.pages.map((P,p)=>`<div class="card"><div class="row"><input data-f="pages.${p}.title" value="${esc(P.title)}" aria-label="Page title" style="font-weight:700;flex:3 1 180px"><span style="flex:0 0 auto">${btn('pup',p,0,0,'↑')} ${btn('pdn',p,0,0,'↓')} ${btn('pdel',p,0,0,'Delete page')}</span></div>`+
   P.sections.map((S,s)=>`<div class="card sec"><div class="row"><input data-f="pages.${p}.sections.${s}.title" value="${esc(S.title)}" aria-label="Section header" placeholder="Section header, e.g. Locker 1" style="flex:3 1 180px"><span style="flex:0 0 auto">${btn('sup',p,s,0,'↑')} ${btn('sdn',p,s,0,'↓')} ${btn('sdup',p,s,0,'Copy')} ${btn('sdel',p,s,0,'✕')}</span></div>
    <input data-f="pages.${p}.sections.${s}.note" value="${esc(S.note)}" placeholder="Section notes (optional)" style="margin-top:6px">`+S.items.map((i,n)=>row(i,p,s,n)).join('')+
    `<p>${btn('iadd',p,s,0,'Add item')} ${btn('ppaste',p,s,0,'Paste a list')}</p>`+(open[p+'.'+s]?`<textarea data-pt rows="5" placeholder="One item per line, for example:&#10;4 x 70mm suction hose&#10;First aid kit (check expiry date)&#10;Pump hours"></textarea><p>${btn('pdo',p,s,0,'Add these items','')}</p>`:'')+'</div>').join('')+`<p>${btn('sadd',p,0,0,'Add section')}</p></div>`).join('')+
  `<p>${btn('padd',0,0,0,'Add page')}</p><p class="err" id="be"></p><div class="row">${btn('save',0,0,0,'Save checklist','')}${btn('prev',0,0,0,'Preview')}</div>`};
 el.oninput=el.onchange=e=>{const t=e.target,f=t.dataset.f;
  if(f){setp(f,t.type==='checkbox'?t.checked:t.type==='number'?(t.value===''?undefined:+t.value):t.value);if(f.endsWith('.type'))draw();return}
  if(t.dataset.r==='esc')ed.escalation.onDefect=[...el.querySelectorAll('[data-r=esc]:checked')].map(x=>x.value);
  if(t.dataset.r==='so')ed.signoffs=[...el.querySelectorAll('[data-r=so]:checked')].map(x=>x.value);
  if(t.dataset.gate!==undefined)ed.gate=t.value.split('\n').map(x=>x.trim()).filter(Boolean).map((q,n)=>({id:'g'+n,q,onYes:{requireComment:true,notify:[]}}))};
 el.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;e.preventDefault();const a=b.dataset.a,p=+b.dataset.p,s=+b.dataset.s,n=+b.dataset.n,P=ed.pages[p],S=P&&P.sections[s];
  const fin=()=>{ed.pages.forEach(x=>x.sections.forEach(y=>y.items=y.items.filter(i=>i.label.trim())));ed.gate=ed.gate.map(q=>({...q,onYes:{requireComment:true,notify:q.onYes?.notify?.length?q.onYes.notify:ed.escalation.onDefect}}));return ed};
  if(a==='cancel')return opt.onCancel();
  if(a==='save'){if(!ed.name.trim()||!ed.applianceCallsign){el.querySelector('#be').textContent='Add a name and choose an appliance first.';return}return opt.onSave(fin())}
  if(a==='prev')return opt.onPreview(fin());
  if(a==='padd')ed.pages.push({id:uid(),title:'New page',sections:[]});
  if(a==='pdel'&&confirm('Delete this page and everything on it?'))ed.pages.splice(p,1);
  if(a==='pup')mv(ed.pages,p,-1);if(a==='pdn')mv(ed.pages,p,1);
  if(a==='sadd')P.sections.push({id:uid(),title:'New section',note:'',items:[]});
  if(a==='sdel'&&confirm('Delete this section?'))P.sections.splice(s,1);
  if(a==='sup')mv(P.sections,s,-1);if(a==='sdn')mv(P.sections,s,1);
  if(a==='sdup')P.sections.splice(s+1,0,{...structuredClone(S),id:uid(),title:S.title+' (copy)',items:S.items.map(i=>({...i,id:uid()}))});
  if(a==='iadd')S.items.push({id:uid(),label:'',type:'tick'});
  if(a==='idel')S.items.splice(n,1);if(a==='iup')mv(S.items,n,-1);if(a==='idn')mv(S.items,n,1);
  if(a==='ppaste')open[p+'.'+s]=!open[p+'.'+s];
  if(a==='pdo'){el.querySelector('[data-pt]').value.split('\n').map(parseLine).filter(Boolean).forEach(i=>S.items.push({id:uid(),...i}));open[p+'.'+s]=false}
  draw()};
 draw()}
