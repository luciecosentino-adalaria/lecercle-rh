import {receptionRowFields} from './book-reception.ts';
import {timelineFieldIds} from './book-timeline.ts';
import {allFields} from './portal-fields';
export type ContractInput={provider:string;siret:string;providerAddress:string;providerContact:string;clients:string;clientAddress:string;clientEmail:string;quoteRef:string;quoteDate:string;termsRef:string;price:string;payments:string;conditions:string;confirmed:boolean};
export const contractFields:{key:Exclude<keyof ContractInput,'confirmed'>;label:string; kind?:'long'|'date'|'email'}[]=[
 {key:'provider',label:'Nom légal du prestataire'},{key:'siret',label:'SIRET'},{key:'providerAddress',label:'Adresse du prestataire'},{key:'providerContact',label:'Contact du prestataire'},
 {key:'clients',label:'Client, titulaires ou raison sociale'},{key:'clientAddress',label:'Adresse des clients'},{key:'clientEmail',label:'E-mail des clients',kind:'email'},
 {key:'quoteRef',label:'Référence exacte du devis approuvé'},{key:'quoteDate',label:'Date du devis',kind:'date'},{key:'termsRef',label:'Référence ou date des CGV applicables'},
 {key:'price',label:'Total TTC du devis (€)'},{key:'payments',label:'Échéancier et moyens de paiement du devis',kind:'long'},{key:'conditions',label:'Conditions particulières convenues',kind:'long'},
];
export type Contract={id:string;serial:number;createdAt:string;by:string;version:1;terms:Omit<ContractInput,'confirmed'>;data:{label:string;value:string}[]};

const MAX=1500;
const normal=(s:string)=>s.replace(/\r\n/g,'\n').trim().normalize('NFC');
const validDate=(x:string)=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const fmt=(x:string)=>validDate(x)?x.split('-').reverse().join('/'):x;
// The new planning controls are operational, not additional terms of the devis.
const existingContractTimingFields=new Set(['mairie','mairiePlace','mairieEnd','ceremony','ceremonyEnd','ceremonyPlace','secularOnSite','photo','photoEnd','photographer','photoLocation','photosOnSite','welcome','welcomeEnd','welcomePlace','cocktail','cocktailEnd','cocktailPlace','stationTime','stationTimeEnd','dinner','dinnerEnd','dinnerPlace','starterTime','starterTimeEnd','mainTime','mainTimeEnd','cheeseTime','cheeseTimeEnd','cakeTime','cakeTimeEnd','dance','danceEnd','night','nightEnd','brunchTime','brunchTimeEnd','brunchInterview']);
const notForTerms=new Set(['planner','access',...receptionRowFields,...timelineFieldIds.filter(key=>!existingContractTimingFields.has(key)),'tastingDate','snackBarNotes','mignardiseAssortment','mignardiseComment','planB','external','council','diet','notes','portions']);
const euro=(raw:string)=>{const s=raw.replace(/[\u0020\u00a0\u202f]/g,'').replace(',','.'); if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(s)||!(Number(s)>0))throw Error('Indique le montant TTC exact du devis.');return Number(s).toFixed(2).replace('.',',');};
export function createContract(values:Record<string,string>,input:unknown,actor:string,serial:number):Contract{
 if(!input||typeof input!=='object'||(input as ContractInput).confirmed!==true)throw Error('Confirme que les éléments correspondent au devis approuvé.');
 const raw=input as Record<string,unknown>,terms:Record<string,string>={};
 for(const f of contractFields){const x=raw[f.key],max=f.kind==='long'?MAX:280;if(typeof x!=='string'||!x.trim()||x.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x))throw Error('Champ obligatoire ou invalide : '+f.label);terms[f.key]=normal(x);}
 terms.siret=terms.siret.replace(/ /g,'');if(!/^\d{14}$/.test(terms.siret))throw Error('Le SIRET doit contenir 14 chiffres.');
 if(!validDate(terms.quoteDate))throw Error('Indique une date de devis valide.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(terms.clientEmail))throw Error('Indique une adresse e-mail de contact valide.');
 terms.price=euro(terms.price);
 const data=allFields.filter(f=>!notForTerms.has(f.id)&&values[f.id]&&!(f.id==='formula'&&values[f.id]==='À définir'))
  .map(f=>({label:f.label,value:f.kind==='date'?fmt(values[f.id]):values[f.id]}));
 return {id:crypto.randomUUID(),serial,createdAt:new Date().toISOString(),by:actor,version:1,terms:terms as Contract['terms'],data};
}
// Version 1 is deterministic: the active site can always regenerate the frozen contract without
// reading mutable catalog prices, contract terms or staff notes.
const unicode:Record<string,number>={'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'‰':137,'Š':138,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'™':153,'š':154,'œ':156,'ž':158,'Ÿ':159,' ':32};
function hex(x:string){return [...x].map(c=>{const n=c.codePointAt(0)!;return (unicode[c]??(n>=32&&n<=255?n:63)).toString(16).padStart(2,'0')}).join('')}
function wrap(s:string,width:number){
 const result:string[]=[];for(const p of s.split('\n')){
  const words=p.trim().split(/\s+/).flatMap(w=>w.length>width?(w.match(new RegExp('.{1,'+width+'}','gu'))??[w]):[w]);
  let cur='';for(const w of words){if(cur&&cur.length+w.length+1>width){result.push(cur);cur=w;}else cur=cur?cur+' '+w:w;}
  result.push(cur);
 }return result;
}
export function renderContract(c:Contract):ArrayBuffer{
 const pages:string[]=[];let stream='',y=0;
 const t=(value:string,x:number,dy:number,size=10,bold=false)=>stream+='BT /'+(bold?'FB':'F')+' '+size+' Tf '+x+' '+dy+' Td <'+hex(value)+'> Tj ET\n';
 function start(){if(stream)pages.push(stream);stream='0.69 0.63 0.37 RG 0.8 w 42 792 m 553 792 l S\n';t('LE CERCLE-PROJECT   |   PRESTATION TRAITEUR',42,803,11,true);y=767;}
 function text(label:string,body:string){for(const line of wrap(label?label+' : '+body:body,75)){if(y<60)start();t(line,43,y);y-=15;}y-=5;}
 function title(s:string){if(y<90)start();t(s,43,y,12,true);y-=23;}
 const {terms:p}=c;start();t('Contrat de prestation traiteur',42,y,23,true);y-=30;
 text('', 'À signer · Version '+c.serial+' · '+fmt(c.createdAt.slice(0,10))+' · Réf. '+c.id.slice(0,8));
 title('1. Les parties');
 text('Prestataire',p.provider+' · SIRET '+p.siret+'\n'+p.providerAddress+'\n'+p.providerContact);
 text('Clients',p.clients+'\n'+p.clientAddress+'\n'+p.clientEmail);
 title('2. Prestation convenue');
 c.data.forEach(x=>text(x.label,x.value));
 title('3. Devis, prix et modalités');
 text('Devis approuvé',p.quoteRef+' du '+fmt(p.quoteDate));
 text('Prix total TTC',p.price+' €');
 text('Paiement',p.payments);
 text('Conditions particulières',p.conditions);
 text('Conditions générales applicables',p.termsRef);
 text('', 'Le devis approuvé et les CGV référencés font partie du dossier. Les joindre à ce document lors de sa présentation à la signature.');
 if(y<170)start();
 title('4. Signature des parties');
 text('', 'Fait à _________________________     Le _________________________');
 text('', 'Client 1 : _____________________________   Signature : __________________________');
 text('', 'Client 2 : _____________________________   Signature : __________________________');
 text('', 'Pour le prestataire : _____________________   Signature : __________________________');
 text('', 'Ce document est un contrat à signer. Sa génération ne vaut ni signature ni acceptation.');
 pages.push(stream);
 const objects:string[]=['<< /Type /Catalog /Pages 2 0 R >>','',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 const kids:number[]=[];
 for(let i=0;i<pages.length;i++){
  const id=objects.length+1;kids.push(id);
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 3 0 R /FB 4 0 R >> >> /Contents '+(id+1)+' 0 R >>');
  const content=pages[i]+'BT /F 8 Tf 42 34 Td <'+hex('Le Cercle-Project  ·  Réf. '+c.id.slice(0,8)+'  ·  '+(i+1)+' / '+pages.length)+'> Tj ET\n';
  objects.push('<< /Length '+content.length+' >>\nstream\n'+content+'endstream');
 }
 objects[1]='<< /Type /Pages /Count '+kids.length+' /Kids [ '+kids.map(x=>x+' 0 R').join(' ')+' ] >>';
 let pdf='%PDF-1.4\n';const offs=[0];
 objects.forEach((s,i)=>{offs.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+s+'\nendobj\n';});
 const from=pdf.length;pdf+='xref\n0 '+offs.length+'\n0000000000 65535 f \n'+offs.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offs.length+' /Root 1 0 R >>\nstartxref\n'+from+'\n%%EOF\n';
 return new TextEncoder().encode(pdf).buffer as ArrayBuffer;
}
