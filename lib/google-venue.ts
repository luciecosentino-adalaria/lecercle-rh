export type VenueSuggestion={id:string;label:string};
export type MapsBindings={GOOGLE_PLACES_API_KEY?:unknown;GOOGLE_PLACES_ENABLED?:unknown};
const url='https://places.googleapis.com/v1/places:autocomplete';
const fieldMask='suggestions.placePrediction.placeId,suggestions.placePrediction.text.text';

export function mapsKey(bindings:MapsBindings):string|null{
 const key=bindings.GOOGLE_PLACES_API_KEY;
 return bindings.GOOGLE_PLACES_ENABLED==='true'&&typeof key==='string'&&key.trim()?key.trim():null;
}
export function googlePlaceId(value:unknown):string|null{
 return typeof value==='string'&&/^[A-Za-z0-9_-]{1,512}$/.test(value)?value:null;
}
export function mapsPlaceUrl(id:unknown,manualVenue:string):string|null{
 const placeId=googlePlaceId(id);
 if(!placeId)return null;
 const query=manualVenue.trim()||'Lieu de réception';
 return 'https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query,query_place_id:placeId});
}

export function venueTerm(value:unknown):string|null{
 if(typeof value!=='string'||value.length>120||/[\x00-\x1f\x7f@]|https?:\/\//i.test(value))return null;
 const term=value.trim();
 return [...term].length>=3?term:null;
}

export async function boundedVenueTerm(req:Request):Promise<string|null>{
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))return null;
 const size=req.headers.get('content-length');
 if(size!==null&&(!/^\d+$/.test(size)||Number(size)>1024))return null;
 if(!req.body)return null;
 const reader=req.body.getReader(),data=new Uint8Array(1024);
 let offset=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   if(value.byteLength>data.length-offset){void reader.cancel().catch(()=>{});return null}
   data.set(value,offset);offset+=value.byteLength;
  }
  const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,offset)));
  return parsed&&typeof parsed==='object'&&Object.keys(parsed).length===1?venueTerm(parsed.query):null;
 }catch{return null}
 finally{reader.releaseLock()}
}

export async function googleVenueSuggestions(term:string,key:string,send:typeof fetch=fetch):Promise<VenueSuggestion[]>{
 const response=await send(url,{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),
  headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':fieldMask},
  // No session token, Place Details or geocoding: a staff-triggered prediction request only.
  body:JSON.stringify({input:term,languageCode:'fr',regionCode:'fr'}),
 });
 if(!response.ok)throw Error('Suggestions Google Maps indisponibles.');
 const payload=await response.json() as {suggestions?:unknown};
 if(!Array.isArray(payload?.suggestions))return [];
 const unique=new Set<string>(),out:VenueSuggestion[]=[];
 for(const raw of payload.suggestions.slice(0,5)){
  const prediction=raw?.placePrediction;
  const id=googlePlaceId(prediction?.placeId),label=prediction?.text?.text;
  if(!id||typeof label!=='string'||!label.trim()||label.length>500||/[\x00-\x1f\x7f]/.test(label)||unique.has(id))continue;
  unique.add(id);out.push({id,label});
 }
 return out;
}
