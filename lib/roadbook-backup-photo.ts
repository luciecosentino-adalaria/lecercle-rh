import {DOSSIER_PHOTO_MAX_BYTES,isDossierPhotoType,type DossierPhotoType} from './dossier-photo';
export type BackupPhoto={mime:DossierPhotoType;bytes:ArrayBuffer};

export async function fetchBackupPhoto(id:string,request:typeof fetch=fetch):Promise<BackupPhoto|null>{
 const r=await request('/api/traiteur/photo?dossier='+encodeURIComponent(id),{
  cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(3500),
 });
 if(r.status===204)return null;
 const mime=r.headers.get('content-type')?.toLowerCase()??'';
 if(!r.ok||!isDossierPhotoType(mime))throw Error('Photo indisponible.');
 const bytes=await r.arrayBuffer();
 if(!bytes.byteLength||bytes.byteLength>DOSSIER_PHOTO_MAX_BYTES)throw Error('Photo illisible.');
 return {mime,bytes};
}

async function jpegFromWebP(bytes:ArrayBuffer):Promise<ArrayBuffer>{
 const source=new Blob([bytes],{type:'image/webp'});
 let image:CanvasImageSource,width:number,height:number;
 let bitmap:ImageBitmap|undefined,url:string|undefined;
 try{
  if(typeof createImageBitmap==='function'){
   bitmap=await createImageBitmap(source);image=bitmap;width=bitmap.width;height=bitmap.height;
  }else{
   url=URL.createObjectURL(source);const img=new Image();img.src=url;await img.decode();
   image=img;width=img.naturalWidth;height=img.naturalHeight;
  }
  if(!width||!height)throw Error('Photo illisible.');
  const scale=Math.min(1,1280/Math.max(width,height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Photo illisible.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const output=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
  if(!output?.size)throw Error('Photo illisible.');
  return await output.arrayBuffer();
 }finally{bitmap?.close();if(url)URL.revokeObjectURL(url)}
}

export async function appendRoadbookPhoto(pdf:ArrayBuffer,photo:BackupPhoto):Promise<ArrayBuffer>{
 const {PDFDocument,StandardFonts,rgb}=await import('pdf-lib');
 const d=await PDFDocument.load(pdf,{updateMetadata:false});
 const image=photo.mime==='image/png'?await d.embedPng(photo.bytes):await d.embedJpg(photo.mime==='image/jpeg'?photo.bytes:await jpegFromWebP(photo.bytes));
 if(!image.width||!image.height)throw Error('Photo illisible.');
 const page=d.addPage([595.28,841.89]);
 const gold=rgb(.69,.63,.37),color=rgb(.15,.15,.15);
 const bold=await d.embedFont(StandardFonts.HelveticaBold);
 const regular=await d.embedFont(StandardFonts.Helvetica);
 page.drawText('LE CERCLE-PROJECT   |   COPIE CONFIDENTIELLE',{x:42,y:803,size:11,font:bold,color});
 page.drawLine({start:{x:42,y:792},end:{x:553,y:792},thickness:.8,color:gold});
 page.drawText('Annexe · Photo du dossier',{x:42,y:753,size:21,font:bold,color});
 const {width,height}=image.scaleToFit(511,640);
 page.drawImage(image,{x:(595.28-width)/2,y:724-height,width,height});
 page.drawLine({start:{x:42,y:61},end:{x:553,y:61},thickness:.8,color:gold});
 page.drawText('Usage interne · Ne pas diffuser',{x:42,y:40,size:9,font:regular,color});
 return Uint8Array.from(await d.save({updateFieldAppearances:false})).buffer;
}
