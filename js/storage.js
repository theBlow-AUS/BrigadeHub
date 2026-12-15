// STORAGE ADAPTER CONTRACT. Every backend (local, Google, self-host, ...) implements the same methods,
// so modules never know where data lives. Collections are plain names ('config','members','checks'...).
//   get(collection,id) -> doc|null      put(collection,id,doc) -> doc      delete(collection,id)
//   list(collection) -> doc[]           append(collection,entry) -> doc (id and _at added; for event logs)
// Step 2 adds GoogleAdapter (Apps Script web app) and later SelfHostAdapter with the same shape.
export class LocalAdapter{
  constructor(ns='bh'){this.ns=ns}
  k(c,i){return `${this.ns}:${c}:${i}`}
  async get(c,id){const v=localStorage.getItem(this.k(c,id));return v?JSON.parse(v):null}
  async put(c,id,doc){localStorage.setItem(this.k(c,id),JSON.stringify(doc));return doc}
  async delete(c,id){localStorage.removeItem(this.k(c,id))}
  async list(c){const p=`${this.ns}:${c}:`;return Object.keys(localStorage).filter(k=>k.startsWith(p)).map(k=>JSON.parse(localStorage.getItem(k)))}
  async append(c,e){const id=Date.now()+'-'+Math.random().toString(36).slice(2,7);return this.put(c,id,{...e,id,_at:new Date().toISOString()})}
  async wipe(){Object.keys(localStorage).filter(k=>k.startsWith(this.ns+':')).forEach(k=>localStorage.removeItem(k))}
}
export function createStorage(){return new LocalAdapter()} // later: choose by data/backend.json
