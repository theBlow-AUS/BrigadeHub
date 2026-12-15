export const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const safeUrl=u=>/^https?:\/\//i.test(String(u).trim())?String(u).trim():'';
// templates may list items as plain strings; expand them to objects
export const normTemplate=t=>({...t,sections:t.sections.map(s=>({...s,items:s.items.map(i=>typeof i==='string'?{label:i}:i)}))});
