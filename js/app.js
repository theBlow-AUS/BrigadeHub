import {createStorage,findBackend,LocalAdapter,BACKEND_RE} from './storage.js';
import {MODULES} from './modules.js';
import {runWizard} from './wizard.js';
import {esc,safeUrl,normTemplate} from './util.js';
const $=s=>document.querySelector(s),app=$('#app');
const ctx={store:null,remote:false,url:'',cfg:null,templates:[],role:sessionStorage.getItem('bh_role')||''};
ctx.hash=async(pin,salt)=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pin)))].map(x=>x.toString(16).padStart(2,'0')).join('');
ctx.save=async c=>{ctx.cfg=c;await ctx.store.put('config','brigade',{id:'brigade',...c});theme()};
const colours=(p,a)=>{const r=document.documentElement.style;if(p)r.setProperty('--red',p);if(a)r.setProperty('--gold',a)};
const theme=()=>colours(ctx.cfg?.brand?.primary,ctx.cfg?.brand?.accent);
const title=(n,s)=>`<div><h1>${esc(n)}</h1><small>${s}</small></div>`;
ctx.setBack=f=>{ctx.onBack=f||null;const b=$('#bb');if(b)b.disabled=!ctx.onBack&&(location.hash===''||location.hash==='#/')};
function bar(on){$('#bar').innerHTML=on?'<button class="g" id="bb">← Back</button><button class="g" id="bl">Log out</button>':'';ctx.setBack(null)}
function back(){if(ctx.onBack)return ctx.onBack();if(location.hash&&location.hash!=='#/')location.hash='#/'}
async function logout(){try{if(ctx.remote)await ctx.store.logout()}catch(e){}sessionStorage.clear();ctx.role='';if(ctx.remote)ctx.cfg=null;location.hash='#/';route()}
$('#bar').onclick=e=>{if(e.target.id==='bb')back();if(e.target.id==='bl')logout()};
function header(){const c=ctx.cfg;$('#hd').innerHTML=(c.brand.logo?`<img src="${esc(c.brand.logo)}" alt="">`:'')+title(c.name,'Brigade Operations Hub')+(ctx.role==='admin'?'<a href="#/settings">Settings</a>':'')}
function gate(){
 app.innerHTML='<form class="card" id="g"><label for="pin">Enter your PIN</label><input id="pin" type="password" autocomplete="off" autofocus><p class="err" id="ge"></p><button>Open</button></form>';
 if(ctx.remote)ctx.store.ping().then(p=>{if(p.name)$('#hd').innerHTML=title(p.name,'Brigade Operations Hub');colours(p.primary,p.accent);if(!p.setup)$('#ge').textContent='Setup is not finished. The sheet owner needs to set the admin PIN.'}).catch(()=>{$('#ge').textContent='Cannot reach the backend. Check your connection.'});
 $('#g').onsubmit=async e=>{e.preventDefault();const pin=$('#pin').value.trim();let r='';
  if(ctx.remote){$('#ge').textContent='Checking...';try{r=await ctx.store.login(pin);ctx.cfg=await ctx.store.get('config','brigade')}catch(err){$('#ge').textContent=err.message;return}}
  else{const h=await ctx.hash(pin,ctx.cfg.pins.salt);r=h===ctx.cfg.pins.admin?'admin':(ctx.cfg.pins.member&&h===ctx.cfg.pins.member)?'member':'';if(!r){$('#ge').textContent='That PIN is not right.';return}}
  ctx.role=r;sessionStorage.setItem('bh_role',r);theme();route()}}
function hub(){const on=MODULES.filter(m=>m.planned||ctx.cfg.modules.includes(m.id));
 app.innerHTML='<div class="grid">'+on.map(m=>m.planned?`<div class="tile soon"><span class="ic">${m.icon}</span><b>${esc(m.name)}</b><i>Planned</i></div>`:`<a class="tile" href="#/m/${m.id}"><span class="ic">${m.icon}</span><b>${esc(m.name)}</b><i>${esc(m.desc)}</i></a>`).join('')+'</div>'+
 (ctx.cfg.links.length?'<h2>Useful links</h2><div class="grid">'+ctx.cfg.links.map(l=>`<a class="tile gold" href="${esc(l.url)}" target="_blank" rel="noopener"><span class="ic">${esc(l.icon||'🔗')}</span><b>${esc(l.name)}</b></a>`).join('')+'</div>':'')}
function settings(){if(ctx.role!=='admin'){location.hash='#/';return}
 const c=ctx.cfg,share=ctx.remote?location.origin+location.pathname+'?backend='+encodeURIComponent(ctx.url):'',hasLocal=ctx.remote&&localStorage.getItem('bh:config:brigade');
 app.innerHTML=`<h2>Settings</h2><div class="card"><b>Useful links</b>`+c.links.map((l,n)=>`<p>${esc(l.icon||'🔗')} ${esc(l.name)} <span class="m">${esc(l.url)}</span> <button class="g" data-d="${n}">Remove</button></p>`).join('')+
 `<div class="row"><input id="ln" placeholder="Name"><input id="lu" placeholder="https://..."><input id="li" placeholder="Emoji" size="3"></div><p><button id="la">Add link</button></p><p class="err" id="le"></p></div>
 <div class="card"><b>Backend</b>`+(ctx.remote?`<p>Connected to the Google backend. Data is shared and PINs are checked on the server.</p><label>Link for other devices</label><input readonly value="${esc(share)}">${hasLocal?'<p><button class="g" id="imp">Copy this browser\'s demo data to the backend</button></p>':''}<p><button class="g" id="dis">Disconnect this device</button></p>`:
 `<p>Running in demo mode: data stays in this browser. Paste your Google backend address to share data across devices.</p><input id="bu" placeholder="https://script.google.com/macros/s/.../exec"><p><button id="bc">Connect</button></p><p class="err" id="be"></p>`)+`</div>
 <div class="card"><b>Modules</b>${MODULES.filter(m=>!m.planned).map(m=>`<label style="font-weight:400"><input type="checkbox" data-mod="${m.id}"${c.modules.includes(m.id)?' checked':''}> ${m.icon} ${esc(m.name)}</label>`).join('')}</div>
 <div class="card"><b>Setup</b><p><button class="g" id="rw">Re-run setup wizard</button> ${ctx.remote?'':'<button class="g" id="wp">Clear demo data</button>'}</p></div>
 <div class="card"><b>Config (no PINs shown)</b><textarea rows="8" readonly>${esc(JSON.stringify({...c,pins:undefined,brand:{...c.brand,logo:c.brand.logo?'(image)':''}},null,1))}</textarea></div>`;
 app.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{c.links.splice(+b.dataset.d,1);await ctx.save(c);settings()});
 $('#la').onclick=async()=>{const u=safeUrl($('#lu').value),n=$('#ln').value.trim();if(!n||!u){$('#le').textContent='Enter a name and a web address starting with http:// or https://.';return}c.links.push({name:n,url:u,icon:$('#li').value.trim()});await ctx.save(c);settings()};
 app.querySelectorAll('[data-mod]').forEach(b=>b.onchange=async()=>{c.modules=[...app.querySelectorAll('[data-mod]:checked')].map(x=>x.dataset.mod);await ctx.save(c)});
 $('#rw').onclick=()=>runWizard(app,ctx,()=>{location.hash='#/';route()});
 if($('#wp'))$('#wp').onclick=async()=>{if(confirm('This removes all data saved in this browser. Continue?')){await ctx.store.wipe();sessionStorage.clear();location.reload()}};
 if($('#bc'))$('#bc').onclick=async()=>{const u=$('#bu').value.trim();if(!BACKEND_RE.test(u)){$('#be').textContent='That does not look like a web app address from Apps Script.';return}
  try{const p=await new (await import('./storage.js')).GoogleAdapter(u).ping();if(!p.ok)throw 0}catch(e){$('#be').textContent='Could not reach that address. Check the deployment allows Anyone.';return}
  localStorage.setItem('bh_backend',u);sessionStorage.clear();location.reload()};
 if($('#dis'))$('#dis').onclick=()=>{localStorage.removeItem('bh_backend');sessionStorage.clear();location.reload()};
 if($('#imp'))$('#imp').onclick=async()=>{const L=new LocalAdapter();let n=0;try{for(const k of ['config','checklists','checks','defects'])for(const d of await L.list(k)){if(k==='config')delete d.pins;await ctx.store.put(k,d.id,d);n++}alert(n+' records copied.')}catch(e){alert('Copy stopped: '+e.message)}}}
function route(){
 if(ctx.remote&&!ctx.role){bar(false);return gate()}
 if(!ctx.cfg){
  if(ctx.remote&&ctx.role!=='admin'){bar(true);$('#hd').innerHTML=title('Brigade Hub','Setup pending');app.innerHTML='<div class="card">Setup has not been finished yet. Ask your brigade admin to sign in and complete it.</div>';return}
  bar(true);$('#hd').innerHTML=title('Brigade Hub','First-time setup');return runWizard(app,ctx,()=>{location.hash='#/';route()})}
 header();if(!ctx.remote&&ctx.cfg.pins&&!ctx.role){bar(false);return gate()}
 bar(true);
 const h=location.hash,m=h.match(/^#\/m\/([\w-]+)/);
 if(h==='#/settings')return settings();
 if(m){const mod=MODULES.find(x=>x.id===m[1]&&!x.planned);if(mod){app.innerHTML='<div id="mod"></div>';return mod.render($('#mod'),ctx)}}
 hub()}
ctx.route=route;
addEventListener('hashchange',route);
(async()=>{try{ctx.templates=(await (await fetch('data/templates.json')).json()).map(normTemplate)}catch(e){ctx.templates=[]}
 ctx.url=await findBackend();ctx.remote=!!ctx.url;ctx.store=createStorage(ctx.url);
 if(ctx.remote){if(!sessionStorage.getItem('bh_tok'))ctx.role='';if(ctx.role){try{ctx.cfg=await ctx.store.get('config','brigade')}catch(e){ctx.role=''}}}
 else ctx.cfg=await ctx.store.get('config','brigade');
 theme();route()})();
