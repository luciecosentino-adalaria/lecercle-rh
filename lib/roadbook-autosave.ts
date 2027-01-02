// Roadbook edit buffer. Only fields the user has left go into the automatic
// queue. Keep a second copy of the exact submitted values until acknowledged.
type Fields=Record<string,string>;
export class RoadbookAutosave{
 draft:Fields={};
 private queued:Fields={};
 blocked=false;
 stage(key:string,value:string){this.draft={...this.draft,[key]:value};}
 enqueue(keys:readonly string[]){
  for(const key of keys)if(Object.hasOwn(this.draft,key))this.queued[key]=this.draft[key];
 }
 next(values:Fields){
  const submitted=this.queued;this.queued={};
  const fields:Fields={};
  for(const [key,value] of Object.entries(submitted)){
   // Empty childMenus means explicitly no structured portions, not missing legacy data.
   if(value!==(values[key]??'')||(key==='childMenus'&&!Object.hasOwn(values,key)))fields[key]=value;
   else if(this.draft[key]===value)this.remove(key);
  }
  return fields;
 }
 received(fields:Fields){
  for(const [key,value] of Object.entries(fields))
   if(this.draft[key]===value)this.remove(key);
 }
 fail(){this.blocked=true;this.queued={};}
 clear(){this.draft={};this.queued={};this.blocked=false;}
 private remove(key:string){const next={...this.draft};delete next[key];this.draft=next;}
}

/** An explicit click on a lock is serialized with the field-save queue. Never
 *  rebase against a GET: only a previously acknowledged snapshot may advance
 *  the revision. The caller must prevent navigation/other mutations until done. */
 type LockSnapshot={id:string;rev:number;values:Fields;locks:string[]};
 type LockTask<T extends LockSnapshot>={
  buffer:RoadbookAutosave;
  inFlight:Promise<void>|null;
  current:()=>T|undefined;
  field:string;
  targetLocked:boolean;
  save:(current:T,fields:Fields)=>Promise<T>;
  toggle:(current:T,field:string)=>Promise<T>;
  syncDraft:()=>void;
 };
 export async function saveThenLock<T extends LockSnapshot>(task:LockTask<T>):Promise<T>{
  const {buffer,field,targetLocked,save,toggle,syncDraft}=task;
  if(task.inFlight)await task.inFlight;
  // Autosave has already surfaced the conflict. Do not retry it implicitly or
  // discard the draft as a side effect of locking an unrelated field.
  if(buffer.blocked)throw Error('Enregistrement précédent non confirmé. La saisie reste à l’écran ; vérifie les modifications avant de réessayer.');
  let current=task.current();
  if(!current)throw Error('Ce dossier n’est plus disponible en modification.');
  buffer.enqueue(Object.keys(buffer.draft));
  while(true){
   const fields=buffer.next(current.values);syncDraft();
   if(!Object.keys(fields).length)break;
   try{current=await save(current,fields)}catch(e){buffer.fail();throw e}
   buffer.received(fields);syncDraft();
  }
  if(Object.keys(buffer.draft).length)throw Error('Des modifications restent à enregistrer. Vérifie la saisie avant de réessayer.');
  if(current.locks.includes(field)===targetLocked)return current;
  const saved=await toggle(current,field);
  if(saved.locks.includes(field)!==targetLocked)throw Error('Le nouvel état du verrou n’a pas été confirmé.');
  return saved;
 }

/** Bound the entire request, including the response body. An interrupted write may
 * already have committed: never pretend it failed definitively or replay it here. */
export async function portalJson<T>(url:string,init:RequestInit,request:typeof fetch=fetch,deadlineMs=20_000):Promise<{response:Response;data:T}>{
 const controller=new AbortController();
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  return await Promise.race([
   (async()=>{const response=await request(url,{...init,signal:controller.signal});return {response,data:await response.json() as T};})(),
   new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(Error('Le serveur ne répond pas. L’enregistrement n’est pas confirmé ; conserve la saisie et réessaie.'));controller.abort();},deadlineMs);}),
  ]);
 }finally{if(timer!==undefined)clearTimeout(timer);}
}
