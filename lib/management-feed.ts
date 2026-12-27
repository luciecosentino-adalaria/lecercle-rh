const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export const createManagementToken=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
export const validManagementToken=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const hashManagementToken=async(value:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
export const managementFeedPath='/api/traiteur/calendrier-abonnement';
export const feedHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
export const feedTable='CREATE TABLE IF NOT EXISTS management_calendar_subscription (id INTEGER PRIMARY KEY CHECK(id=1), token_hash TEXT NOT NULL, updated_at TEXT NOT NULL)';
