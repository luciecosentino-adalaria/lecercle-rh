const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export type ManagementFeedMode='discret'|'detaille';
export const detailedToken=(value:string)=>value.startsWith('detail-');
export const createManagementToken=(mode:ManagementFeedMode='discret')=>(mode==='detaille'?'detail-':'')+hex(crypto.getRandomValues(new Uint8Array(32)));
export const validManagementToken=(value:unknown):value is string=>typeof value==='string'&&/^(?:detail-)?[a-f0-9]{64}$/.test(value);
export const hashManagementToken=async(value:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
// The scope is bound to the entire secret. Removing or adding its prefix cannot broaden access.
export const storedManagementToken=async(value:string)=>(detailedToken(value)?'detail:':'')+await hashManagementToken(value);
type NameSource={occasion?:string;planningSource?:unknown;names:readonly string[];events?:ReadonlyArray<{text:string}>};
export function managementFirstNames(dossier:NameSource){
 const isExplicitImport=dossier.planningSource&&dossier.events?.some(entry=>entry.text==='Prénoms du dossier renseignés');
 if(dossier.planningSource?(!isExplicitImport||!!dossier.occasion&&dossier.occasion!=='Mariage'):dossier.occasion!=='Mariage')return '';
 if(!Array.isArray(dossier.names)||dossier.names.length!==2)return '';
 const names=dossier.names.map(name=>typeof name==='string'?name.trim().normalize('NFC'):'');
 // Keep unambiguous single or hyphenated values from first-name fields, never split a full name or reuse a title.
 return names.every(name=>name.length<=50&&/^\p{L}[\p{L}\p{M}]*(?:[-‐]\p{L}[\p{L}\p{M}]*)*$/u.test(name))?names.join(' et '):'';
}
export const managementFeedPath='/api/traiteur/calendrier-abonnement';
export const feedHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
export const feedTable='CREATE TABLE IF NOT EXISTS management_calendar_subscription (id INTEGER PRIMARY KEY CHECK(id=1), token_hash TEXT NOT NULL, updated_at TEXT NOT NULL)';
