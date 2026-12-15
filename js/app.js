import {createStorage} from './storage.js';
import {MODULES} from './modules.js';
import {runWizard} from './wizard.js';
import {esc,safeUrl,normTemplate} from './util.js';
const $=s=>document.querySelector(s),app=$('#app');
const ctx={store:createStorage(),cfg:null,templates:[],role:sessionStorage.getItem('bh_role')||''};
ctx.hash=async(pin,salt)=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pin)))].map(x=>x.toString(16).padStart(2,'0')).join('');
ctx.save=async c=>{ctx.cfg=c;await ctx.store.put('config','brigade',{id:'brigade',...c});theme()};
const theme=()=>{const b=ctx.cfg?.brand||{},r=document.documentElement.style;if(b.primary)r.setProperty('--red',b.primary);if(b.accent)r.setProperty('--gold',b.accent)};
function header(){const c=ctx.cfg;$('#hd').innerHTML=(c.brand.logo?`<img src="${esc(c.brand.logo)}" alt="">`:'')+`<div><h1>${esc(c.name)}</h1><small>Brigade Operations Hub</small></div>`+(ctx.role==='admin'?'<a href="#/settings">Settings</a>':'')}
function gate(){app.innerHTML='<form class="card" id="g"><label for="pin">Enter your PIN</label><input id="pin" inputmode="numeric" autocomplete="off" autofocus><p class="err" id="ge"></p><button>Open</button></form>';
 $('#g').onsubmit=async e=>{e.preventDefault();const h=await ctx.hash($('#pin').value.trim(),ctx.cfg.pins.salt);
  const r=h===ctx.cfg.pins.admin?'admin':(ctx.cfg.pins.member&&h===ctx.cfg.pins.member)?'member':'';
  if(!r){$('#ge').textContent='That PIN is not right.';return}ctx.role=r;sessionStorage.setItem('bh_role',r);route()}}
function hub(){const on=MODULES.filter(m=>m.planned||ctx.cfg.modules.includes(m.id));
 app.innerHTML='<div class="grid">'+on.map(m=>m.planned?`<div class="tile soon"><span class="ic">${m.icon}</span><b>${esc(m.name)}</b><i>Planned</i></div>`:`<a class="tile" href="#/m/${m.id}"><span class="ic">${m.icon}</span><b>${esc(m.name)}</b><i>${esc(m.desc)}</i></a>`).join('')+'</div>'+
 (ctx.cfg.links.length?'<h2>Useful links</h2><div class="grid">'+ctx.cfg.links.map(l=>`<a class="tile gold" href="${esc(l.url)}" target="_blank" rel="noopener"><span class="ic">${esc(l.icon||'🔗')}</span><b>${esc(l.name)}</b></a>`).join('')+'</div>':'')}
function settings(){if(ctx.role!=='admin'){location.hash='#/';return}
 const c=ctx.cfg;app.innerHTML=`<a class="back" href="#/">Back to hub</a><h2>Settings</h2><div class="card"><b>Useful links</b>`+c.links.map((l,n)=>`<p>${esc(l.icon||'🔗')} ${esc(l.name)} <span class="m">${esc(l.url)}</span> <button class="g" data-d="${n}">Remove</button></p>`).join('')+
 `<div class="row"><input id="ln" placeholder="Name"><input id="lu" placeholder="https://..."><input id="li" placeholder="Emoji" size="3"></div><p><button id="la">Add link</button></p><p class="err" id="le"></p></div>
 <div class="card"><b>Setup</b><p><button class="g" id="rw">Re-run setup wizard</button> <button class="g" id="wp">Clear demo data</button></p></div>
 <div class="card"><b>Config (no PINs shown)</b><textarea rows="8" readonly>${esc(JSON.stringify({...c,pins:undefined,brand:{...c.brand,logo:c.brand.logo?'(image)':''}},null,1))}</textarea></div>`;
 app.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{c.links.splice(+b.dataset.d,1);await ctx.save(c);settings()});
 $('#la').onclick=async()=>{const u=safeUrl($('#lu').value),n=$('#ln').value.trim();if(!n||!u){$('#le').textContent='Enter a name and a web address starting with http:// or https://.';return}c.links.push({name:n,url:u,icon:$('#li').value.trim()});await ctx.save(c);settings()};
 $('#rw').onclick=()=>runWizard(app,ctx,()=>{location.hash='#/';route()});
 $('#wp').onclick=async()=>{if(confirm('This removes all data saved in this browser. Continue?')){await ctx.store.wipe();sessionStorage.clear();location.reload()}}}
function route(){
 if(!ctx.cfg){$('#hd').innerHTML='<div><h1>Brigade Hub</h1><small>First-time setup</small></div>';return runWizard(app,ctx,()=>{location.hash='#/';route()})}
 header();if(ctx.cfg.pins&&!ctx.role)return gate();
 const h=location.hash,m=h.match(/^#\/m\/([\w-]+)/);
 if(h==='#/settings')return settings();
 if(m){const mod=MODULES.find(x=>x.id===m[1]&&!x.planned);if(mod){app.innerHTML='<a class="back" href="#/">Back to hub</a><div id="mod"></div>';return mod.render($('#mod'),ctx)}}
 hub()}
addEventListener('hashchange',route);
(async()=>{try{ctx.templates=(await (await fetch('data/templates.json')).json()).map(normTemplate)}catch(e){ctx.templates=[]}
 ctx.cfg=await ctx.store.get('config','brigade');theme();route()})();
