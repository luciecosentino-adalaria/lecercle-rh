'use client';
import {useState} from 'react';
import {whatsappBrochureLink} from '../../lib/book-share-documents';
import {canShareClientPdf,shareClientPdf} from '../../lib/client-pdf-share';
import {BookAdminPage} from './book-admin-page';
type Doc={id:string;title:string;uploaded:boolean;date?:string;publicUrl?:string};
function Brochure({doc,reload}:{doc:Doc;reload:()=>void}){
 const [file,setFile]=useState<File|null>(null),[prepared,setPrepared]=useState<File|null>(null),[status,setStatus]=useState(''),[approved,setApproved]=useState(false),[busy,setBusy]=useState(false);
 const url='/api/traiteur/documents?id='+encodeURIComponent(doc.id);
 async function upload(){
  if(!file||!approved)return;
  setBusy(true);setStatus('');
  try{const form=new FormData();form.set('id',doc.id);form.set('file',file);form.set('approved','yes');const r=await fetch('/api/traiteur/documents',{method:'POST',body:form});if(!r.ok)throw Error((await r.json() as {error?:string}).error||'Import impossible.');setFile(null);setPrepared(null);setApproved(false);setStatus('Plaquette enregistrée.');reload()}catch(e){setStatus(e instanceof Error?e.message:'Import impossible.')}finally{setBusy(false)}
 }
 async function prepare(){
  setBusy(true);setStatus('');
  try{const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw Error('Téléchargement impossible.');const blob=await res.blob(),f=new File([blob],'Le-Cercle-'+doc.id+'.pdf',{type:'application/pdf'});setPrepared(f);if(!canShareClientPdf(navigator,f))setStatus('Le partage de fichier n’est pas pris en charge ici. Téléchargez le PDF et joignez-le au message WhatsApp.')}catch(e){setStatus(e instanceof Error?e.message:'Préparation impossible.')}finally{setBusy(false)}
 }
 return <section className="pc-card"><h2>{doc.title}</h2><p>{doc.uploaded?'PDF importé'+(doc.date?' le '+new Date(doc.date).toLocaleDateString('fr-FR'):''):doc.publicUrl?'Plaquette publique datée de décembre 2025 · vérifier l’édition':'Plaquette à importer'}</p>
 {doc.publicUrl&&<div className="book-actions"><a href={doc.publicUrl} target="_blank" rel="noreferrer">Ouvrir le PDF</a><a href={whatsappBrochureLink(doc.publicUrl)} target="_blank" rel="noreferrer">Partager par WhatsApp</a></div>}
 {doc.uploaded&&<div className="book-actions"><a href={url}>Télécharger le PDF</a><button type="button" disabled={busy} onClick={prepare}>Préparer le partage sur téléphone</button>{prepared&&canShareClientPdf(navigator,prepared)&&<button type="button" onClick={()=>{void shareClientPdf(navigator,prepared).then(result=>setStatus(result==='unavailable'?'Partage indisponible. Téléchargez le PDF et joignez-le manuellement.':result==='cancelled'?'Partage annulé.':'Choisissez WhatsApp dans les applications proposées.'))}}>Partager le PDF (WhatsApp)</button>}<a href={whatsappBrochureLink()} target="_blank" rel="noreferrer">Ouvrir WhatsApp · joindre le PDF téléchargé</a></div>}
 <details><summary>{doc.uploaded?'Remplacer par une nouvelle version':'Importer la plaquette à partager'}</summary><form onSubmit={e=>{e.preventDefault();void upload()}}><label>PDF (25 Mo maximum)<input required type="file" accept=".pdf,application/pdf" onChange={e=>setFile(e.target.files?.[0]??null)}/></label><label className="book-confirm"><input required type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/>Cette version est validée pour le partage aux clients.</label><button disabled={busy||!approved||!file}>Enregistrer le PDF</button></form></details>
 {status&&<p role="status">{status}</p>}</section>
}
export default function BookDocuments(){return <BookAdminPage active="documents">{(data,reload)=><><section className="pc-card"><p>Retrouvez les plaquettes commerciales en français et en anglais. Les PDF importés restent privés et sont partagés comme fichiers, jamais par un lien d’administration. Sur ordinateur, téléchargez le PDF puis joignez-le à votre message WhatsApp.</p></section><div className="book-docs">{(data as Doc[]).map(doc=><Brochure key={doc.id} doc={doc} reload={reload}/>)}</div></>}</BookAdminPage>}
