'use client';
import {useEffect,useRef,useState} from 'react';
import {canShareClientPdf,shareClientPdf,whatsappRecapLink} from '../../lib/client-pdf-share';

export type PreparedClientPdf={bytes:ArrayBuffer;filename:string};

export default function ClientPdfShare({disabled,dirty,prepare,download}:{
 disabled:boolean;dirty:boolean;
 prepare:()=>Promise<PreparedClientPdf|undefined>;
 download:(bytes:ArrayBuffer,filename:string)=>void;
}){
 const [ready,setReady]=useState<{pdf:PreparedClientPdf;file:File}|null>(null);
 const [working,setWorking]=useState(false);
 const [sharing,setSharing]=useState(false);
 const [status,setStatus]=useState('');
 const [fallback,setFallback]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null);
 const panel=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(dirty){setReady(null);setStatus('');setFallback(false)}},[dirty]);
 useEffect(()=>{if(ready) panel.current?.focus()},[ready]);
 async function prepareClick(){
  if(disabled||dirty||working)return;
  setWorking(true);setStatus('');setFallback(false);
  try{
   const pdf=await prepare();
   if(!pdf)return;
   setReady({pdf,file:new File([pdf.bytes],pdf.filename,{type:'application/pdf'})});
  }catch(e){setStatus(e instanceof Error?e.message:'Impossible de préparer le PDF client.')}
  finally{setWorking(false)}
 }
 async function shareClick(){
  if(!ready||disabled||dirty||sharing)return;
  setSharing(true);setStatus('');
  try{
   const result=await shareClientPdf(navigator,ready.file);
   if(result==='unavailable'){
    setFallback(true);setStatus('Le partage direct n’est pas disponible. Télécharge le PDF et joins-le dans WhatsApp.');
   }else if(result==='handed-off'){
    setStatus('Le PDF a été remis au menu de partage. Vérifie la conversation et valide l’envoi dans WhatsApp.');
   }
  }finally{setSharing(false)}
 }
 return <div>
  <button ref={trigger} type="button" disabled={disabled||dirty||working} aria-expanded={!!ready&&!dirty} onClick={()=>{
   if(ready){panel.current?.focus();return}
   void prepareClick();
  }}>{working?'Préparation du PDF…':'Partager sur WhatsApp'}</button>
  {!ready&&status&&<p role="alert" className="pc-alert">{status}</p>}
  {ready&&!dirty&&<div ref={panel} tabIndex={-1} role="region" aria-label="Partager le récapitulatif client" className="pc-note">
   <p><strong>{ready.pdf.filename}</strong><br/>Choisis la conversation des mariés et valide l’envoi dans WhatsApp. Le site n’envoie rien tout seul.</p>
   <div className="pc-actions">
    {!fallback&&typeof navigator!=='undefined'&&canShareClientPdf(navigator,ready.file)&&<button type="button" disabled={disabled||sharing} onClick={()=>void shareClick()}>Ouvrir le menu de partage</button>}
    <button type="button" disabled={disabled||sharing} onClick={()=>download(ready.pdf.bytes,ready.pdf.filename)}>Télécharger le PDF</button>
    <a href={whatsappRecapLink()} target="_blank" rel="noopener noreferrer">Ouvrir WhatsApp pour joindre le PDF</a>
    <button type="button" disabled={sharing} onClick={()=>{setReady(null);setStatus('');setFallback(false);trigger.current?.focus()}}>Fermer</button>
   </div>
   {status&&<p role="status">{status}</p>}
  </div>}
 </div>
}
