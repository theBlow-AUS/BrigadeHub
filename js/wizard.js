import {MODULES} from './modules.js';
import {esc,slug} from './util.js';
const ROLES=[['oic','Officer in Charge'],['equipment-officer','Equipment Officer'],['duty-dc','Duty DC or district contact']];
const STATES=['NSW','VIC','QLD','SA','WA','TAS','NT','ACT','Other'];
const split=s=>String(s||'').split(/[;,\s]+/).filter(Boolean);
export function runWizard(el,ctx,done){
 const st=structuredClone(ctx.cfg||{brand:{primary:'#b3262b',accent:'#c9a84c'},idLabel:'Member ID',tz:'Australia/Sydney',state:'NSW',roles:[],appliances:[],modules:MODULES.filter(m=>!m.planned).map(m=>m.id),links:[]});
 let i=0,err='';
 const emailOf=id=>(st.roles.find(r=>r.id===id)||{emails:[]}).emails.join('; ');
 const steps=[
 {t:'Your brigade',body:()=>`<label>Brigade name</label><input name="name" required value="${esc(st.name)}">
  <div class="row"><div><label>Short code</label><input name="code" value="${esc(st.code)}" placeholder="e.g. INGL"></div><div><label>State or territory</label><select name="state">${STATES.map(s=>`<option${s===st.state?' selected':''}>${s}</option>`).join('')}</select></div></div>
  <div class="row"><div><label>Member ID label</label><input name="idLabel" value="${esc(st.idLabel)}"></div><div><label>Time zone</label><input name="tz" value="${esc(st.tz)}"></div></div>
  <label>Logo (optional, under 100 KB)</label><input type="file" name="logo" accept="image/*">
  <div class="row"><div><label>Main colour</label><input type="color" name="primary" value="${st.brand.primary}"></div><div><label>Accent colour</label><input type="color" name="accent" value="${st.brand.accent}"></div></div>`,
  async take(f){if(!f.get('name').trim())return 'Please enter the brigade name.';
   Object.assign(st,{name:f.get('name').trim(),code:f.get('code').trim(),state:f.get('state'),idLabel:f.get('idLabel').trim()||'Member ID',tz:f.get('tz').trim()});
   st.brand={primary:f.get('primary'),accent:f.get('accent'),logo:st.brand.logo};
   const lf=f.get('logo');if(lf&&lf.size){if(lf.size>100e3)return 'That logo is over 100 KB.';st.brand.logo=await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.readAsDataURL(lf)})}}},
 {t:'Roles to notify',body:()=>`<p class="m">When something needs attention, the app notifies whoever holds these roles. Add an email or a group address for each (separate several with a semicolon). You can leave them blank for now.</p>`+ROLES.map(([id,l])=>`<label>${l}</label><input name="e_${id}" value="${esc(emailOf(id))}">`).join('')+`<label>Other roles (one per line)</label><textarea name="others" rows="3">${esc(st.roles.filter(r=>!ROLES.some(x=>x[0]===r.id)).map(r=>r.label).join('\n'))}</textarea>`,
  take(f){st.roles=[...ROLES.map(([id,label])=>({id,label,emails:split(f.get('e_'+id))})),...f.get('others').split('\n').map(s=>s.trim()).filter(Boolean).map(label=>({id:slug(label),label,emails:[]}))]}},
 {t:'Appliances',body:()=>`<p class="m">Add each vehicle and pick a starter checklist. Templates can be edited later.</p>`+st.appliances.map((a,n)=>`<div class="card">${esc(a.callsign)}: ${esc(a.name)} <span class="tag">${esc(a.template||'no template')}</span> <button type="button" class="g" data-del="${n}">Remove</button></div>`).join('')+
  `<div class="row"><div><label>Callsign</label><input id="ac"></div><div><label>Name</label><input id="an"></div><div><label>Template</label><select id="at"><option value="">None yet</option>${ctx.templates.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></div></div><p><button type="button" class="g" id="add">Add appliance</button></p>`,
  take(){}},
 {t:'Modules',body:()=>`<p class="m">Switch on what your brigade wants. Planned modules show on the hub as coming soon.</p>`+MODULES.map(m=>`<label><input type="checkbox" name="m" value="${m.id}"${st.modules.includes(m.id)?' checked':''}${m.planned?' disabled':''}> ${m.icon} ${esc(m.name)} ${m.planned?'<span class="tag">planned</span>':''}</label>`).join(''),
  take(f){st.modules=f.getAll('m')}},
 {t:'Access',body:()=>`<p class="m">This preview stores everything in this browser, so the PIN is a demo lock only. Real enforcement happens on the server once a Google or self-hosted backend is connected.</p><label>Admin PIN (6 or more digits)</label><input name="ap" inputmode="numeric" autocomplete="off" ${st.pins?'':'required'}><label>Member PIN (optional)</label><input name="mp" inputmode="numeric" autocomplete="off">${st.pins?'<p class="m">Leave blank to keep the current PINs.</p>':''}`,
  async take(f){const a=f.get('ap').trim(),m=f.get('mp').trim();if(a&&!/^\d{6,}$/.test(a))return 'The admin PIN needs 6 or more digits.';if(m&&!/^\d{6,}$/.test(m))return 'The member PIN needs 6 or more digits.';if(!a&&!st.pins)return 'Please set an admin PIN.';
   const salt=st.pins?.salt||crypto.randomUUID();st.pins={salt,admin:a?await ctx.hash(a,salt):st.pins.admin,member:m?await ctx.hash(m,salt):st.pins?.member||''}}},
 {t:'Finish',body:()=>`<div class="card"><b>${esc(st.name)}</b> (${esc(st.state)})<br>${st.roles.length} roles, ${st.appliances.length} appliances, ${st.modules.length} modules switched on.</div><p class="m">Finishing saves your setup. You can change anything later from Settings.</p>`,take(){}}];
 if(ctx.remote)steps.splice(steps.findIndex(s=>s.t==='Access'),1);
 const draw=()=>{const s=steps[i];ctx.setBack(i?()=>{i--;err='';draw()}:ctx.cfg?()=>{if(location.hash==='#/settings')ctx.route();else location.hash='#/settings'}:null);el.innerHTML=`<p class="m">Setup, step ${i+1} of ${steps.length}</p><h2>${s.t}</h2><form id="f" class="card">${s.body()}<p class="err">${esc(err)}</p><div class="row">${i?'<button type="button" class="g" id="bk">Back</button>':''}<button>${i===steps.length-1?'Finish':'Next'}</button></div></form>`;
  const f=el.querySelector('#f');
  if(i===2){f.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{st.appliances.splice(+b.dataset.del,1);draw()});f.querySelector('#add').onclick=()=>{const c=f.querySelector('#ac').value.trim(),n=f.querySelector('#an').value.trim();if(c){st.appliances.push({callsign:c,name:n,template:f.querySelector('#at').value});draw()}}}
  if(i)f.querySelector('#bk').onclick=()=>{i--;err='';draw()};
  f.onsubmit=async e=>{e.preventDefault();err=await steps[i].take(new FormData(f))||'';if(err){draw();return}
   if(i<steps.length-1){i++;draw()}else{await ctx.save(st);done()}}};
 draw()}
