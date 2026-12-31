import {env} from 'cloudflare:workers';
import {adminHeaders,adminJson,bookAdminAccess} from '../../../../lib/book-admin-access';
import {brochureSlots,brochurePrefix,validBrochureSlot,publicFrenchBrochure} from '../../../../lib/book-share-documents';
const MAX=25*1024*1024;
const key=(id:string)=>brochurePrefix+id+'.pdf';
export async function GET(req:Request){
 if(!await bookAdminAccess(req))return adminJson({error:'Accès réservé à l’administration Traiteur.'},403);
 try{
  const id=new URL(req.url).searchParams.get('id');
  if(id){
   if(!validBrochureSlot(id))return adminJson({error:'Document inconnu.'},404);
   const file=await env.MEDIA.get(key(id));
   if(!file)return adminJson({error:'Document non importé.'},404);
   return new Response(file.body,{headers:{...adminHeaders,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Le-Cercle-'+id+'.pdf"'}});
  }
  const slots=await Promise.all(brochureSlots.map(async([id,title])=>{
   const f=await env.MEDIA.head(key(id));
   return {id,title,uploaded:!!f,date:f?.uploaded?.toISOString(),publicUrl:id==='traiteur-fr'&&!f?publicFrenchBrochure:undefined};
  }));
  return adminJson(slots);
 }catch{return adminJson({error:'Documents temporairement indisponibles.'},503)}
}
export async function POST(req:Request){
 if(!await bookAdminAccess(req,true))return adminJson({error:'Accès réservé à l’administration Traiteur.'},403);
 try{
  if(Number(req.headers.get('content-length'))>MAX+65536)return adminJson({error:'PDF trop volumineux.'},413);
  const form=await req.formData(),id=form.get('id'),file=form.get('file');
  if(!validBrochureSlot(id)||!(file instanceof File)||!file.size||file.size>MAX||file.type!=='application/pdf')return adminJson({error:'Choisir une plaquette PDF de 25 Mo maximum.'},400);
  if(new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=='%PDF-')return adminJson({error:'Fichier PDF invalide.'},400);
  if(form.get('approved')!=='yes')return adminJson({error:'Confirmez que cette version peut être partagée.'},400);
  await env.MEDIA.put(key(id),await file.arrayBuffer(),{httpMetadata:{contentType:'application/pdf'}});
  return adminJson({ok:true});
 }catch{return adminJson({error:'Import impossible.'},400)}
}
