// Fixed routing from query strings to private storage. Never interpolate caller-controlled SQL.
export function dossierPhotoSlot(usage:string|null){
 switch(usage){
  case null:return {table:'dossier_client_photos',sharedWithCouple:false,dessertOnly:false} as const;
  case 'inspiration-dessert':return {table:'dossier_dessert_photos',sharedWithCouple:true,dessertOnly:true} as const;
  case 'implantation-salle':return {table:'dossier_layout_photos',sharedWithCouple:true,dessertOnly:false} as const;
  case 'inspiration-deco-table':return {table:'dossier_table_decor_photos',sharedWithCouple:true,dessertOnly:false} as const;
  default:return null;
 }
}
export const DOSSIER_PHOTO_MAX_BYTES=1024*1024;
export const DOSSIER_PHOTO_MAX_SIDE=4096;
export const DOSSIER_PHOTO_MAX_PIXELS=12_000_000;
export const DOSSIER_PHOTO_TYPES=['image/jpeg','image/png','image/webp'] as const;
export type DossierPhotoType=typeof DOSSIER_PHOTO_TYPES[number];
export const DOSSIER_PHOTO_EMPTY='"absent"';
export class DossierPhotoError extends Error{
 constructor(message:string,readonly status:number){super(message)}
}

export function isDossierPhotoType(t:string):t is DossierPhotoType{
 return (DOSSIER_PHOTO_TYPES as readonly string[]).includes(t);
}
export function photoVersion(header:string|null):string|null{
 if(header===DOSSIER_PHOTO_EMPTY)return 'absent';
 return /^"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}"$/.test(header??'')?header!.slice(1,-1):null;
}
const signature=(b:Uint8Array,offset:number,s:string)=>s.length+offset<=b.length&&[...s].every((c,i)=>b[offset+i]===c.charCodeAt(0));
function dimensions(b:Uint8Array,mime:DossierPhotoType):[number,number]|null{
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(mime==='image/png'){
  if(b.length<45||!signature(b,0,'\x89PNG\r\n\x1a\n')||v.getUint32(8)!==13||!signature(b,12,'IHDR'))return null;
  let p=33,hasData=false;
  while(p+12<=b.length){
   const size=v.getUint32(p),end=p+12+size;
   if(end>b.length)return null;
   if(signature(b,p+4,'IDAT'))hasData=true;
   if(signature(b,p+4,'IEND'))return size===0&&end===b.length&&hasData?[v.getUint32(16),v.getUint32(20)]:null;
   p=end;
  }
  return null;
 }
 if(mime==='image/webp'){
  if(b.length<25||!signature(b,0,'RIFF')||!signature(b,8,'WEBP')||v.getUint32(4,true)!==b.length-8)return null;
  let p=12,canvas:[number,number]|null=null,actual:[number,number]|null=null;
  while(p+8<=b.length){
   const length=v.getUint32(p+4,true),at=p+8,end=at+length+(length&1);
   if(end>b.length)return null;
   if(signature(b,p,'VP8X')){
    if(length!==10||(b[at]&2))return null;
    const u24=(i:number)=>b[i]+(b[i+1]<<8)+(b[i+2]<<16);
    canvas=[1+u24(at+4),1+u24(at+7)];
   }else if(signature(b,p,'VP8L')&&length>=5&&b[at]===0x2f){
    const bits=v.getUint32(at+1,true);
    actual=[1+(bits&0x3fff),1+((bits>>>14)&0x3fff)];
   }else if(signature(b,p,'VP8 ')&&length>=10&&!(b[at]&1)&&b[at+3]===0x9d&&b[at+4]===0x01&&b[at+5]===0x2a){
    actual=[v.getUint16(at+6,true)&0x3fff,v.getUint16(at+8,true)&0x3fff];
   }
   p=end;
  }
  if(p!==b.length||!actual||(canvas&&(canvas[0]!==actual[0]||canvas[1]!==actual[1])))return null;
  return actual;
 }
 if(b.length<13||b[0]!==0xff||b[1]!==0xd8||b[b.length-2]!==0xff||b[b.length-1]!==0xd9)return null;
 let frame:[number,number]|null=null,p=2;
 while(p+3<b.length){
  if(b[p++]!==0xff)return null;
  while(b[p]===0xff)p++;
  const marker=b[p++];
  if(p+2>b.length)return null;
  const length=v.getUint16(p);
  if(length<2||p+length>b.length-2)return null;
  if(marker===0xda)return length>=6?frame:null;
  if([0xc0,0xc1,0xc2].includes(marker)){
   if(frame||length<8)return null;
   frame=[v.getUint16(p+5),v.getUint16(p+3)];
  }
  p+=length;
 }
 return null;
}

export async function readDossierPhoto(request:Request):Promise<{mime:DossierPhotoType;bytes:ArrayBuffer}>{
 const mime=(request.headers.get('content-type')??'').trim().toLowerCase();
 if(!isDossierPhotoType(mime))throw new DossierPhotoError('Choisis une photo JPEG, PNG ou WebP.',415);
 const length=request.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>DOSSIER_PHOTO_MAX_BYTES))
  throw new DossierPhotoError('La photo ne doit pas dépasser 1 Mo.',413);
 if(!request.body)throw new DossierPhotoError('Aucune photo reçue.',400);
 const reader=request.body.getReader(),buffer=new Uint8Array(DOSSIER_PHOTO_MAX_BYTES);
 let offset=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   if(value.byteLength>DOSSIER_PHOTO_MAX_BYTES-offset){
    void reader.cancel().catch(()=>{});
    throw new DossierPhotoError('La photo ne doit pas dépasser 1 Mo.',413);
   }
   buffer.set(value,offset);offset+=value.byteLength;
  }
 }finally{reader.releaseLock()}
 const bytes=buffer.slice(0,offset),size=dimensions(bytes,mime);
 if(!size||!size.every(n=>n>0&&n<=DOSSIER_PHOTO_MAX_SIDE)||size[0]*size[1]>DOSSIER_PHOTO_MAX_PIXELS)
  throw new DossierPhotoError('L’image est illisible ou ses dimensions sont trop grandes.',400);
 return {mime,bytes:bytes.buffer};
}
