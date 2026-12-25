import {chouxText} from './book-details.ts';
import {clientExtraGuests} from './client-roadbook-recap';
import {allFields,starterPlanned} from './portal-fields';

type DossierSnapshot = {
 id:string;rev:number;starterIncluded?:boolean;names:[string,string];values:Record<string,string>;
 title?:string;serviceNote?:string;editable?:boolean;status:string;guestSource?:{total?:number;label?:string};
};

export function mayBackup(d:DossierSnapshot|undefined,mode:string){
 return !!d?.editable&&d.status!=='archived'&&mode!=='client';
}

export async function confirmedBackup<D extends DossierSnapshot>(d:D,edits:Record<string,string>,read:()=>Promise<D|undefined>,save:()=>Promise<D|undefined>){
 const pending=Object.keys(edits).length>0;
 const canonical=await (pending?save():read());
 if(!mayBackup(canonical,'team')||!canonical||canonical.id!==d.id||canonical.rev<d.rev||(pending&&canonical.rev===d.rev))
  throw Error('Aucune sauvegarde de ce dossier n’a pu être confirmée.');
 return canonical;
}

const cp1252:Record<string,number>={'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159,' ':32};
function hex(s:string){return [...s.normalize('NFC')].map(c=>{
 const n=c.codePointAt(0)!;
 return (cp1252[c]??(n>=32&&n<=255?n:63)).toString(16).padStart(2,'0');
}).join('')}
function lines(value:string){
 const rows:string[]=[];
 for(const raw of value.replace(/\r\n?/g,'\n').split('\n')){
  const words=raw.trim().split(/\s+/).flatMap(word=>word.match(/.{1,55}/gu)??[]);
  let row='';
  for(const word of words){
   if(row&&row.length+word.length+1>55){rows.push(row);row=''}
   row+=(row?' ':'')+word;
  }
  rows.push(row);
 }
 return rows;
}
const fmtDate=(x:string)=>/^\d{4}-\d{2}-\d{2}$/.test(x)?x.split('-').reverse().join('/'):x;
const fmtStamp=(at:Date)=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Paris'}).format(at);
export function backupFileName(d:Pick<DossierSnapshot,'names'|'title'|'values'>,at:Date,local:boolean,culinary=false){
 const encoder=new TextEncoder();
 const forFile=(value:string)=>{
  const clean=value.normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').replace(/^[. ]+|[. ]+$/g,'');
  let out='',bytes=0;
  for(const char of clean){bytes+=encoder.encode(char).length;if(bytes>64)break;out+=char}
  return out.replace(/[. ]+$/g,'');
 };
 const participants=d.names.map(forFile).filter(Boolean).join(' et ')||forFile(d.title||'')||'Prestation';
 const rawDate=d.values.date||'';
 const eventDate=/^\d{4}-\d{2}-\d{2}$/.test(rawDate)&&Number.isFinite(Date.parse(rawDate))&&new Date(rawDate).toISOString().slice(0,10)===rawDate?rawDate:'date à préciser';
 const parts=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(at).map(p=>[p.type,p.value]));
 const saved=parts.year+'-'+parts.month+'-'+parts.day+'_'+parts.hour+'-'+parts.minute+'-'+parts.second;
 return participants+(culinary?' - Expérience culinaire':'')+' - prestation '+eventDate+' - sauvegarde '+saved+(local?' - non-enregistree':'')+'.pdf';
}

export function renderRoadbookBackup(d:DossierSnapshot,{at,local=false}:{at:Date;local?:boolean}):ArrayBuffer{
 const pages:string[]=[];let stream='',y=0;
 const t=(s:string,x:number,dy:number,size=11,bold=false)=>stream+='BT /'+(bold?'FB':'F')+' '+size+' Tf '+x+' '+dy+' Td <'+hex(s)+'> Tj ET\n';
 function start(){
  if(stream)pages.push(stream);
  stream='0.69 0.63 0.37 RG 0.8 w 42 792 m 553 792 l S\n';
  t('LE CERCLE-PROJECT   |   COPIE CONFIDENTIELLE',42,803,11,true);
  if(local){
   stream+='0.79 0.69 0.69 rg BT /FB 38 Tf 0.92 0.39 -0.39 0.92 133 350 Tm <'+hex('NON ENREGISTRÉE')+'> Tj ET\n';
   stream+='0.57 0.14 0.14 rg\n';t('NON ENREGISTRÉE SUR LE SITE',42,771,12,true);stream+='0 g\n';
  } else t('Copie de la version enregistrée sur le site',42,771,11,true);
  t(fmtStamp(at)+' (heure de Paris) · Révision '+d.rev+(local?' (base locale)':''),42,753,10);
  y=723;
 }
 function body(s:string){for(const line of lines(s)){if(y<60)start();t(line,42,y,9.5);y-=13;}y-=6;}
 function section(s:string,size=14){if(y<100)start();t(s,42,y,size,true);y-=21;}
 function field(label:string,value:string|undefined){
  if(!value?.trim())return;
  if(y<95)start();
  t(label,42,y,10,true);y-=14;body(value);
 }
 start();section('Compte rendu de secours',22);
 body(d.title||d.names.filter(Boolean).join(' & ')||'Prestation');
 body(local?'Copie locale des saisies visibles. La sauvegarde en ligne n’a pas été confirmée. Vérifier la dernière version du site avant toute ressaisie.':'Copie datée des informations enregistrées. Ne se met pas à jour avec le dossier.');
 body('Document de travail : ne vaut ni devis, ni contrat, ni accord client, ni GO.');
 const attendance=new Set(['adults','children','providers',...allFields.filter(f=>f.id.startsWith('part')).map(f=>f.id)]);
 section('Effectifs');
 const hasSplit=['adults','children','providers'].some(k=>d.values[k]?.trim());
 if(d.guestSource?.label||d.guestSource?.total!=null)field(hasSplit?'Effectif du calendrier (référence)':'Effectif prévu (calendrier)',d.guestSource.label||String(d.guestSource.total));
 for(const f of allFields.filter(f=>attendance.has(f.id)&&!f.id.startsWith('part')))field(f.label,d.values[f.id]);
 const guestExtras=clientExtraGuests(d.values,d.guestSource?.total);
 if(guestExtras.length){
  section('Convives supplémentaires');
  body(guestExtras.map(e=>e.label+' +'+e.extra).join(' · '));
 }
 for(const f of allFields.filter(f=>f.id.startsWith('part')))field(f.label,d.values[f.id]);
 section('Date, lieu et déroulé');
 for(const f of allFields.filter(f=>!attendance.has(f.id)&&!menu.has(f.id)&&(!['starterTime','starterTimeEnd'].includes(f.id)||d.starterIncluded||starterPlanned(d.values))))field(f.label,f.kind==='date'?fmtDate(d.values[f.id]||''):d.values[f.id]);
 section('Choix culinaires');
 for(const f of allFields.filter(f=>menu.has(f.id)))field(f.label,f.id==='chouxFlavours'?chouxText(d.values):d.values[f.id]);
 if(d.serviceNote?.trim()){section('Note de service interne · confidentielle');field('Réservée aux équipes',d.serviceNote);}
 pages.push(stream);
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 const kids:number[]=[];
 for(let i=0;i<pages.length;i++){
  const id=objects.length+1;kids.push(id);
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 3 0 R /FB 4 0 R >> >> /Contents '+(id+1)+' 0 R >>');
  const content=pages[i]+'BT /F 8 Tf 42 34 Td <'+hex('Le Cercle-Project  ·  Copie confidentielle  ·  '+(i+1)+' / '+pages.length)+'> Tj ET\n';
  objects.push('<< /Length '+content.length+' >>\nstream\n'+content+'endstream');
 }
 objects[1]='<< /Type /Pages /Count '+kids.length+' /Kids [ '+kids.map(x=>x+' 0 R').join(' ')+' ] >>';
 let pdf='%PDF-1.4\n';const offs=[0];
 objects.forEach((s,i)=>{offs.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+s+'\nendobj\n';});
 const from=pdf.length;pdf+='xref\n0 '+offs.length+'\n0000000000 65535 f \n'+offs.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offs.length+' /Root 1 0 R >>\nstartxref\n'+from+'\n%%EOF\n';
 return new TextEncoder().encode(pdf).buffer as ArrayBuffer;
}

const menu=new Set(['customTitle','customDetails','snackBarNotes','formula','bites','wine','soft','station','starter','main','sides','cheese','dessert','chouxFlavours','brunch','portions','diet']);
