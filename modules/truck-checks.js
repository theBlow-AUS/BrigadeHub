import {esc} from '../js/util.js';
const badge=i=>({level:'level',reading:'reading',expiry:'expiry date',test:'test'}[i.type]||'');
export default {id:'truck-checks',name:'Truck checks',icon:'🚒',desc:'Appliance checklists and defects',
 render(el,ctx){
  const A=ctx.cfg.appliances||[];
  if(!A.length){el.innerHTML='<div class="card">No appliances yet. An admin can add them under Settings, then Re-run setup.</div>';return}
  const role=id=>(ctx.cfg.roles.find(r=>r.id===id)||{label:id}).label;
  el.innerHTML='<label for="ap">Appliance</label><select id="ap">'+A.map((a,i)=>`<option value="${i}">${esc(a.callsign)}: ${esc(a.name)}</option>`).join('')+'</select><div id="tp"></div>';
  const draw=()=>{const a=A[$('#ap').value],t=ctx.templates.find(x=>x.id===a.template);
   if(!t){$('#tp').innerHTML='<div class="card m">This appliance has no template yet.</div>';return}
   let g='',h=`<div class="card"><b>${esc(t.name)}</b><br><span class="m">${esc(t.frequency)}${t.handover?', signed by incoming crew':''}. Defects notify: ${(t.escalation?.onDefect||[]).map(r=>esc(role(r))).join(', ')||'nobody set'}.</span></div>`;
   if(t.gate)h+='<div class="card"><b>Completion questions</b><ul>'+t.gate.map(q=>`<li>${esc(q.q)} <span class="tag">if yes: comment, notify ${q.onYes.notify.map(r=>esc(role(r))).join(', ')}</span></li>`).join('')+'</ul></div>';
   t.sections.forEach(s=>{if(s.group&&s.group!==g){g=s.group;h+=`<h2>${esc(g)}</h2>`}
    h+=`<div class="card sec"><h3>${esc(s.title)}</h3>${s.note?`<p class="m">${esc(s.note)}</p>`:''}<ul>`+s.items.map(i=>`<li>${esc(i.label)}${badge(i)?`<span class="tag">${badge(i)}${i.threshold?': '+esc(i.threshold):''}${i.target?': '+i.target+esc(i.unit||''):''}</span>`:''}${i.roleOnly?`<span class="tag">${esc(i.roleOnly)} only</span>`:''}</li>`).join('')+'</ul></div>'});
   $('#tp').innerHTML=h+'<p class="m">This is a read-only preview of the template. The check runner, defect workflow and notifications arrive in the truck checks step.</p>'};
  const $=s=>el.querySelector(s);$('#ap').onchange=draw;draw();}};
