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
   if(value!==(values[key]??''))fields[key]=value;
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
