'use client';
import {useEffect,useRef,useState} from 'react';
import {DOSSIER_PHOTO_MAX_BYTES,isDossierPhotoType,photoVersion} from '../../lib/dossier-photo';

const maxOriginal=20*1024*1024;
type Asset={version:string;url?:string};
async function toUpload(file:File):Promise<Blob>{
 if(file.size===0||file.size>maxOriginal)throw Error('Choisis une photo de 20 Mo au maximum.');
 const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const magic=header[0]===0xff&&header[1]===0xd8?'image/jpeg'
  :header.length>=8&&[0x89,0x50,0x4e,0x47,13,10,26,10].every((n,i)=>header[i]===n)?'image/png'
  :header.length===12&&String.fromCharCode(...header.slice(0,4))==='RIFF'&&String.fromCharCode(...header.slice(8,12))==='WEBP'?'image/webp':'';
 if(!magic||(file.type&&(!isDossierPhotoType(file.type.toLowerCase())||file.type.toLowerCase()!==magic)))
  throw Error('Choisis une photo JPEG, PNG ou WebP.');
 let bitmap:ImageBitmap|undefined,objectUrl:string|undefined;
 try{
  let image:CanvasImageSource,width:number,height:number;
  if(typeof createImageBitmap==='function'){
   bitmap=await createImageBitmap(file);
   image=bitmap;width=bitmap.width;height=bitmap.height;
  }else{
   objectUrl=URL.createObjectURL(file);
   const img=new Image();img.src=objectUrl;await img.decode();
   image=img;width=img.naturalWidth;height=img.naturalHeight;
  }
  if(!width||!height)throw Error('Impossible de lire la photo.');
  const scale=Math.min(1,1280/Math.max(width,height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Ce navigateur ne peut pas préparer la photo.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  // Canvas creates a new picture; the original filename and data EXIF are never sent.
  for(const quality of [.84,.7,.5]){
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
   if(blob?.type==='image/jpeg'&&blob.size>0&&blob.size<=DOSSIER_PHOTO_MAX_BYTES)return blob;
  }
  throw Error('Photo trop lourde après compression.');
 }finally{bitmap?.close();if(objectUrl)URL.revokeObjectURL(objectUrl)}
}
async function errorMessage(res:Response){
 const payload=await res.json().catch(()=>({})) as {error?:string};
 return payload.error??'La photo est temporairement indisponible.';
}

export default function DossierClientPhoto({dossierId,source,clientToken,initiallyOpen=false,title='Photo des clients',description='Réservée au responsable du dossier. Elle n’apparaît ni côté client ni dans les PDF.',editable=true,onChange}:{dossierId?:string;source?:string;clientToken?:string;initiallyOpen?:boolean;title?:string;description?:string;editable?:boolean;onChange?:()=>void}){
 const endpoint=source??('/api/traiteur/photo?dossier='+encodeURIComponent(dossierId??''));
 const [open,setOpen]=useState(initiallyOpen),[attempt,setAttempt]=useState(0),[asset,setAsset]=useState<Asset|null>(null);
 const [loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[fault,setFault]=useState(''),[notice,setNotice]=useState('');
 const mutation=useRef<AbortController|null>(null);
 useEffect(()=>()=>{mutation.current?.abort()},[]);
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();let objectUrl:string|undefined;
  setLoading(true);setAsset(null);
  void (async()=>{
   try{
    const res=await fetch(endpoint,{cache:'no-store',credentials:clientToken?'omit':'same-origin',headers:clientToken?{Authorization:'Bearer '+clientToken}:undefined,signal:controller.signal});
    if(!res.ok)throw Error(await errorMessage(res));
    const version=res.headers.get('etag');
    if(!version||!photoVersion(version))throw Error('Version de la photo indisponible. Recharge le champ.');
    const blob=res.status===204?null:await res.blob();
    if(controller.signal.aborted)return;
    if(blob){
     if(!isDossierPhotoType(blob.type)||!blob.size||blob.size>DOSSIER_PHOTO_MAX_BYTES)throw Error('La photo reçue est illisible.');
     objectUrl=URL.createObjectURL(blob);
    }
    setAsset({version,url:objectUrl});
   }catch(error){if(!controller.signal.aborted)setFault(error instanceof Error?error.message:'La photo est indisponible.')}
   finally{if(!controller.signal.aborted)setLoading(false)}
  })();
  return ()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl)};
 },[open,attempt,endpoint,clientToken]);
 async function save(file?:File){
  if(!asset||busy||mutation.current)return;
  if(asset.url&&!window.confirm(file?'Remplacer la photo actuelle ?':'Retirer définitivement cette photo du dossier ?'))return;
  const controller=new AbortController();mutation.current=controller;
  setBusy(true);setFault('');setNotice('');
  try{
   const blob=file?await toUpload(file):undefined;
   if(controller.signal.aborted)return;
   const res=await fetch(endpoint,{method:file?'PUT':'DELETE',body:blob,signal:controller.signal,cache:'no-store',credentials:clientToken?'omit':'same-origin',
    headers:{...(clientToken?{Authorization:'Bearer '+clientToken}:{}),'If-Match':asset.version,...(blob?{'Content-Type':blob.type}:{})}});
   if(!res.ok){
    if(res.status===412)setAttempt(x=>x+1);
    throw Error(await errorMessage(res));
   }
   setNotice(file?'Photo enregistrée.':'Photo retirée.');setAttempt(x=>x+1);onChange?.();
  }catch(error){if(!controller.signal.aborted)setFault(error instanceof Error?error.message:'Impossible de modifier la photo.')}
  finally{if(!controller.signal.aborted){mutation.current=null;setBusy(false)}}
 }
 return <details className="pc-card" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>{title}</summary>
  <div>
   {description&&<p className="pc-note">{description}</p>}
   {fault&&<p role="alert">{fault}</p>}
   {notice&&<p role="status">{notice}</p>}
   {loading&&<p role="status">Chargement de la photo…</p>}
   {asset?.url&&<img src={asset.url} alt={title} style={{display:'block',maxHeight:176,maxWidth:'100%',objectFit:'contain',marginBlock:12,borderRadius:8}}/>}
   {asset&&!asset.url&&<p>Aucune photo.</p>}
   {editable&&asset&&<div className="pc-actions">
    <label className="pc-field">{asset.url?'Remplacer la photo':'Ajouter une photo'}<input type="file" accept="image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp" disabled={busy}
     onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(file)void save(file)}}/></label>
    {asset.url&&<button type="button" disabled={busy} onClick={()=>void save()}>Retirer la photo</button>}
   </div>}
   {fault&&!loading&&!busy&&<button type="button" onClick={()=>{setFault('');setNotice('');setAttempt(x=>x+1)}}>Recharger la photo</button>}
   {busy&&<p role="status">Mise à jour de la photo…</p>}
  </div>
 </details>;
}
