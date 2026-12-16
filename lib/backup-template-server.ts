import {backupTemplateIndex} from './backup-template-index';
export const backupPackSize=1160318;
export const backupPackSha256='fd990fe474a88015c7baf4d416f494454954b21f5c3febfd2f9249432c4e0ebb';
type PackRow={data:number[]};
let archive:Promise<ArrayBuffer|undefined>|undefined;
export async function boundedBackupPack(req:Request){
 if(req.headers.get('content-type')!=='application/gzip'||!req.body)return;
 const reader=req.body.getReader(),out=new Uint8Array(backupPackSize);let filled=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   if(filled+value.length>out.length){await reader.cancel();return}
   out.set(value,filled);filled+=value.length;
  }
 }finally{reader.releaseLock()}
 if(filled!==out.length)return;
 const sha=new Uint8Array(await crypto.subtle.digest('SHA-256',out));
 return Array.from(sha,n=>n.toString(16).padStart(2,'0')).join('')===backupPackSha256?out.buffer:undefined;
}
async function loadArchive(db:D1Database){
 let row:PackRow|null;
 try{row=await db.prepare('SELECT data FROM catering_pdf_templates WHERE version=?').bind(backupPackSha256).first<PackRow>()}
 catch(e){if(e instanceof Error&&e.message.includes('no such table'))return;throw e}
 if(!row||!Array.isArray(row.data)||row.data.length!==backupPackSize)return;
 const bytes=Uint8Array.from(row.data);
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export async function installBackupPack(db:D1Database,data:ArrayBuffer){
 await db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS catering_pdf_templates (version TEXT PRIMARY KEY NOT NULL, data BLOB NOT NULL) STRICT'),
  db.prepare('INSERT OR IGNORE INTO catering_pdf_templates (version,data) VALUES (?,?)').bind(backupPackSha256,data)
 ]);
 archive=undefined;
}
export async function blankBackupTemplate(db:D1Database,key:string){
 const entry=Object.hasOwn(backupTemplateIndex,key)?backupTemplateIndex[key]:undefined;
 if(!entry)return;
 archive??=loadArchive(db).then(bytes=>{if(!bytes)archive=undefined;return bytes},error=>{archive=undefined;throw error});
 const [offset,length]=entry,blob=await archive;
 return blob?.slice(offset,offset+length);
}
