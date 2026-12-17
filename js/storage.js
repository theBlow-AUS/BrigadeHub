// STORAGE ADAPTER CONTRACT. Every backend implements the same methods, so modules never know where data lives.
//   get(collection,id) -> doc|null   put(collection,id,doc) -> doc   delete(collection,id)
//   list(collection,{slim}) -> doc[]  append(collection,entry) -> doc (id and _at added)
export class LocalAdapter{
  constructor(ns='bh'){this.ns=ns}
  k(c,i){return `${this.ns}:${c}:${i}`}
  async get(c,id){const v=localStorage.getItem(this.k(c,id));return v?JSON.parse(v):null}
  async put(c,id,doc){localStorage.setItem(this.k(c,id),JSON.stringify(doc));return doc}
  async delete(c,id){localStorage.removeItem(this.k(c,id))}
  async list(c){const p=`${this.ns}:${c}:`;return Object.keys(localStorage).filter(k=>k.startsWith(p)).map(k=>JSON.parse(localStorage.getItem(k)))}
  async putMany(c,docs){for(const d of docs)await this.put(c,d.id,d)}
  async append(c,e){const id=Date.now()+'-'+Math.random().toString(36).slice(2,7);return this.put(c,id,{...e,id,_at:new Date().toISOString()})}
  async wipe(){Object.keys(localStorage).filter(k=>k.startsWith(this.ns+':')).forEach(k=>localStorage.removeItem(k))}
}
// Google Sheet + Apps Script backend (see backend/google). PINs are checked on the server; the browser only holds a short-lived token.
export class GoogleAdapter{
  constructor(url){this.url=url}
  async call(body){
    const r=await fetch(this.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...body,token:sessionStorage.getItem('bh_tok')||''})});
    const j=await r.json();
    if(j.error==='auth'){sessionStorage.clear();location.reload();throw new Error('Your session ended. Please sign in again.')}
    if(j.error)throw new Error(j.error);return j}
  ping(){return this.call({action:'ping'})}
  logout(){return this.call({action:'logout'})}
  async login(pin){const j=await this.call({action:'login',pin});sessionStorage.setItem('bh_tok',j.token);return j.role}
  async get(c,id){return (await this.call({action:'get',c,id})).doc}
  async put(c,id,doc){await this.call({action:'put',c,id,doc});return doc}
  async delete(c,id){await this.call({action:'delete',c,id})}
  async putMany(c,docs){for(let i=0;i<docs.length;i+=40)await this.call({action:'putmany',c,docs:docs.slice(i,i+40)})}
  async list(c,o={}){return (await this.call({action:'list',c,slim:!!o.slim})).docs}
  async append(c,e){const id=Date.now()+'-'+Math.random().toString(36).slice(2,7);return this.put(c,id,{...e,id,_at:new Date().toISOString()})}
  async wipe(){throw new Error('Not available on a shared backend')}
}
export const BACKEND_RE=/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+\/|macros\/)s\/[\w-]+\/exec$/;
// Where is the backend? ?backend= link (saved on this device), then this device's saved address, then data/backend.json.
export async function findBackend(){
  const q=new URLSearchParams(location.search).get('backend');
  if(q&&BACKEND_RE.test(q)){localStorage.setItem('bh_backend',q);history.replaceState(null,'',location.pathname+location.hash)}
  const l=localStorage.getItem('bh_backend');if(l&&BACKEND_RE.test(l))return l;
  try{const j=await (await fetch('data/backend.json',{cache:'no-store'})).json();if(j.url&&BACKEND_RE.test(j.url))return j.url}catch(e){}
  return ''}
export const createStorage=url=>url?new GoogleAdapter(url):new LocalAdapter();
