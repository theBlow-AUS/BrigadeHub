// Checklist data helpers. A checklist = appliance > pages > sections > items. Stored in the 'checklists' collection.
export const uid=()=>Math.random().toString(36).slice(2,9);
export const TYPES={tick:'Tick box',qty:'Quantity',level:'Level',reading:'Reading',expiry:'Expiry date',test:'Test',text:'Text'};
export const blank=cs=>({id:uid(),applianceCallsign:cs,name:'New checklist',frequency:'each check',handover:false,signoffs:[],gate:[],escalation:{onDefect:[]},version:0,
  pages:[{id:uid(),title:'Page 1',sections:[{id:uid(),title:'Locker 1',note:'',items:[{id:uid(),label:'',type:'tick'}]}]}]});
// Turn one pasted line into an item: "4 x 70mm hose", "Torch x 4", "First aid kit (check expiry date)", "Pump hours ____"
export function parseLine(l){const label=String(l).replace(/^[\s\-*•]+/,'').trim();if(!label)return null;
 const it={label,type:'tick'};const m=label.match(/^(\d+)\s*[x×]\s*(.+)$/i)||label.match(/^(.+?)\s*[x×]\s*(\d+)$/i);
 if(m){const num=/^\d+$/.test(m[1]);it.qty=+(num?m[1]:m[2]);it.label=(num?m[2]:m[1]).trim();it.type='qty'}
 if(/expiry|expires|use by/i.test(label))it.type='expiry';
 else if(/\btest\b|start and run/i.test(label))it.type='test';
 else if(/_{3,}|\bhours\b|pressure/i.test(label))it.type='reading';
 else if(/\blevel\b/i.test(label))it.type='level';
 if(/\(optional\)/i.test(label))it.optional=true;return it}
export function fromTemplate(t,app){const g=new Map();t.sections.forEach(s=>{const k=s.group||s.title;if(!g.has(k))g.set(k,[]);g.get(k).push(s)});
 return{id:uid(),applianceCallsign:app.callsign,name:t.name,frequency:t.frequency||'each check',handover:!!t.handover,signoffs:(t.signoffs||[]).map(x=>x.role),gate:t.gate||[],escalation:{onDefect:[...(t.escalation?.onDefect||[])]},version:1,
  pages:[...g].map(([k,ss])=>({id:uid(),title:k,sections:ss.map(s=>({id:uid(),title:s.title,note:s.note||'',items:s.items.map(i=>({id:uid(),...i,...(i.count&&!i.type?{type:'qty',qty:i.count}:{})}))}))}))}}
// Create each appliance's starter checklist from its chosen template the first time the module opens.
export async function ensureSeeded(ctx){const have=await ctx.store.list('checklists');
 for(const a of ctx.cfg.appliances||[]){if(a.template&&!have.some(c=>c.applianceCallsign===a.callsign)){const t=ctx.templates.find(x=>x.id===a.template);if(t){const c=fromTemplate(t,a);await ctx.store.put('checklists',c.id,c);have.push(c)}}}
 return have}
export const roleLabel=(ctx,id)=>(ctx.cfg.roles.find(r=>r.id===id)||{label:id}).label;
export const roleEmails=(ctx,ids)=>[...new Set(ctx.cfg.roles.filter(r=>ids.includes(r.id)).flatMap(r=>r.emails))];
