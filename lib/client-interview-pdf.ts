import {activeServiceValues,serviceFields,snackBarAnswer,orderedFountainText} from './event-menu.ts';
import {chouxText} from './book-details.ts';
import {PDFDocument,StandardFonts,rgb,type PDFFont} from 'pdf-lib';
import {clientInterviewLogo} from './client-interview-brand';
import {clientExtraGuests,clientTimeline} from './client-roadbook-recap';
import {receptionRowFields} from './book-reception.ts';
import {timelineFieldIds} from './book-timeline.ts';
import {allFields,parts,starterPlanned} from './portal-fields';

type Snapshot={names:readonly string[];values:Record<string,string>;occasion?:string;starterIncluded?:boolean;tasting?:boolean;guestSource?:{total?:number};planningSource?:{formula?:string}};
type Row={label:string;value:string;id?:string;when?:string;place?:string};
export type ClientInterview={names:string,date:string,place:string,extras:Row[],sections:{title:string;rows:Row[]}[]};

const reception=['adults','children','providers',...receptionRowFields,'planB',...parts.map(f=>f.id)] as const;
const times=[...timelineFieldIds,'notes'] as const;
const food=serviceFields.filter(id=>id!=='distinctSpecialMealCount'&&id!=='extraFountainOrders');
const labels=new Map(allFields.map(f=>[f.id,f.label]));
const dateText=(iso:string)=>iso.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1');
const withoutGeneric=(v:string)=>v==='À définir'?'':v;

export function buildClientInterview(d:Snapshot):ClientInterview{
 // Never forward the original object or enumerate all dossier fields; only
 // fields already intended for the couple enter this export.
 const v=activeServiceValues(Object.fromEntries(['date','place',...reception,...times,'tastingDate',...food,'cocktailSoftProvided','nightBar','extraFountainOrders'].filter(k=>k!=='childMenus'||Object.hasOwn(d.values,k)).map(k=>[k,d.values[k]?.trim()||''])),d.tasting||d.occasion==='Dégustation',d.planningSource?.formula);
 const wedding=!d.occasion||d.occasion==='Mariage';
 if(!wedding)for(const k of ['mairie','mairiePlace','ceremony','ceremonyPlace','secularOnSite','dance','tastingDate'])delete v[k];
 v.chouxFlavours=chouxText(v).replaceAll('\n',', ');
 v.extraFountains=orderedFountainText(v);
 v.formula=withoutGeneric(v.formula||'');
 const extra=clientExtraGuests(v,d.guestSource?.total);
 const extraIds=new Set(extra.map(x=>x.id));
 const rows=(keys:readonly string[]):Row[]=>keys.filter(k=>v[k]).map(k=>({id:k,label:labels.get(k)??k,value:k==='tablewareChoices'?v[k].replaceAll('\n',', '):k==='tastingDate'?dateText(v[k]):v[k]}));
 const selectedSnackBar=!d.tasting&&d.occasion!=='Dégustation'&&snackBarAnswer(v)==='Oui';
 if(selectedSnackBar)v.snackBarScheduled='Oui';
 const receptionRows=rows(reception.filter(k=>!extraIds.has(k)));
 if(!['adults','children','providers','part3'].some(k=>v[k])&&Number.isInteger(d.guestSource?.total)&&d.guestSource!.total!>0)receptionRows.unshift({label:'Nombre de convives prévu',value:String(d.guestSource!.total)});
 const timeline=clientTimeline(v,{wedding,starter:!!d.starterIncluded||starterPlanned(v,d.planningSource?.formula),formula:!v.formula||v.formula==='À définir'?d.planningSource?.formula:v.formula});
 return {
  names:d.names.map(n=>n.trim()).filter(Boolean).join(' & ')||'Votre réception',
  date:v.date,place:v.place,
  extras:extra.map(e=>({label:e.label,value:'+'+e.extra+' ('+e.total+' au total)'})),
  sections:[
   {title:'Votre réception',rows:receptionRows},
   {title:'Le déroulé de la journée',rows:[...timeline.map(s=>({label:s.label,value:[s.hours,s.place].filter(Boolean).join(' · '),when:s.hours??'',place:s.place??''})),...rows(['photographer','tastingDate','notes'])]},
   {title:'Boissons et restauration',rows:rows(food.filter(k=>k==='snackBarScheduled'?selectedSnackBar:k!=='formula'||v.formula!=='Sur mesure'||!v.customTitle))},
  ],
 };
}
export function clientInterviewFilename(d:ClientInterview){
 const part=d.names.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100)||'Votre-reception';
 return 'Recapitulatif-entretien-'+part+(/^\d{4}-\d{2}-\d{2}$/.test(d.date)?'-'+d.date:'')+'.pdf';
}

const hex=(n:number)=>rgb((n>>16)/255,(n>>8&255)/255,(n&255)/255);
const ink=hex(0x181817),gold=hex(0xb9ac62),cream=hex(0xf4f1e9),muted=hex(0xd1cdc2),border=hex(0x504b34),field=hex(0x282721);
function printable(v:string,font:PDFFont){
 return [...v.normalize('NFC').replace(/\r\n?/g,'\n')].map(c=>{
  if(c==='\n')return c;
  if(/\s/u.test(c))return ' ';
  try{font.encodeText(c);return c}catch{return '['+c.codePointAt(0)!.toString(16).toUpperCase()+']'}
 }).join('');
}
function wrap(v:string,font:PDFFont,size:number,width:number){
 const result:string[]=[];
 for(const raw of printable(v,font).split('\n')){
  let line='';
  for(const w of raw.trim().split(/\s+/)){
   const combined=line?line+' '+w:w;
   if(font.widthOfTextAtSize(combined,size)<=width){line=combined;continue;}
   if(line)result.push(line);
   line='';
   for(const c of w){if(line&&font.widthOfTextAtSize(line+c,size)>width){result.push(line);line=''}line+=c;}
  }
  result.push(line);
 }
 return result;
}
export async function renderClientInterview(d:ClientInterview,at:Date){
 const pdf=await PDFDocument.create();
 const [display,font,strong,logo]=await Promise.all([
  pdf.embedFont(StandardFonts.TimesRomanBold),pdf.embedFont(StandardFonts.Helvetica),
  pdf.embedFont(StandardFonts.HelveticaBold),pdf.embedPng(clientInterviewLogo),
 ]);
 const atParis=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'}).format(at);
 const W=595.28,H=841.89,X=42,FLOOR=69,WIDTH=W-2*X;
 const pages:{page:ReturnType<typeof pdf.addPage>;chapter:string}[]=[];
 let p:ReturnType<typeof pdf.addPage>, y=0, chapter='';
 const write=(t:string,f:PDFFont,size:number,x:number,b:number,color=cream)=>p.drawText(printable(t,f),{x,y:b,size,font:f,color});
 const rule=(b:number)=>p.drawLine({start:{x:X,y:b},end:{x:W-X,y:b},thickness:.6,color:border});
 const newPage=()=>{
  p=pdf.addPage([W,H]);pages.push({page:p,chapter});
  p.drawRectangle({x:0,y:0,width:W,height:H,color:ink});
  p.drawRectangle({x:X,y:H-51,width:200,height:17,color:gold});
  write(chapter,strong,8,X+8,H-45,ink);
  p.drawImage(logo,{x:W-X-52,y:H-83,width:52,height:52*logo.height/logo.width});
  p.drawLine({start:{x:X,y:H-63},end:{x:W-X-70,y:H-63},thickness:.6,color:border});
  rule(48); y=H-112;
 };
 const need=(h:number)=>{if(y-h<FLOOR)newPage();};
 const paragraph=(v:string,f=font,size=10,lead=16,color=cream)=>{
  for (const t of wrap(v,f,size,WIDTH)){need(lead);write(t,f,size,X,y,color);y-=lead;}
 };
 const heading=(t:string)=>{
  need(78);y-=9;write(t,display,20,X,y,gold);y-=9;rule(y);y-=17;
 };
 const labelRow=(label:string,value:string)=>{
  const lines=wrap(value,font,10,WIDTH-20);
  let idx=0;
  while(idx<lines.length){
   // Keep the label with at least the first line. Repeat it on continuation.
   need(52);
   write(label+(idx?' (suite)':''),strong,9,X,y,muted);
   const count=Math.min(lines.length-idx,Math.max(1,Math.floor((y-FLOOR-32)/14)));
   const top=y-8,h=count*14+12;
   p.drawRectangle({x:X,y:top-h,width:WIDTH,height:h,color:field,borderColor:border,borderWidth:.6});
   for(let j=0;j<count;j++)write(lines[idx+j],font,10,X+10,top-16-j*14);
   idx+=count;y=top-h-15;
  }
 };
 const compactGuests=(rows:Row[])=>{
  const gap=8,w=(WIDTH-gap*(rows.length-1))/rows.length;
  const labels=rows.map(r=>wrap(r.label,strong,9,w-15));
  const values=rows.map(r=>wrap(r.value,font,10,w-16));
  const labelH=Math.max(...labels.map(ls=>ls.length))*12;
  const valueH=Math.max(...values.map(ls=>ls.length))*14+12;
  // Unexpected long values still use the standard paginated renderer.
  if(labelH+valueH>118){for(const r of rows)labelRow(r.label,r.value);return;}
  need(labelH+valueH+20);
  rows.forEach((_,i)=>{
   const x=X+i*(w+gap),top=y-labelH+3;
   labels[i].forEach((l,j)=>write(l,strong,9,x,y-j*12,muted));
   p.drawRectangle({x,y:top-valueH,width:w,height:valueH,color:field,borderColor:border,borderWidth:.6});
   values[i].forEach((v,j)=>write(v,font,10,x+8,top-16-j*14));
  });
  y-=labelH+valueH+13;
 };
 const timelineWidths=[167,120,WIDTH-287];
 const tableHeads=()=>{
  write('ÉTAPE',strong,8,X+8,y,gold);
  write('DÉBUT / FIN',strong,8,X+175,y,gold);
  write('LIEU / REPÈRE',strong,8,X+295,y,gold);
  y-=8;rule(y);
 };
 const timelineRows=(rows:Row[])=>{
  need(65);tableHeads();
  for(const row of rows){
   const lines=[row.label,row.when||'',row.place||''].map((v,i)=>wrap(v,i===0?strong:font,10,timelineWidths[i]-16));
   const total=Math.max(...lines.map(a=>a.length)); let idx=0;
   while(idx<total){
    if(y-32<FLOOR){newPage();heading('Le déroulé de la journée (suite)');tableHeads();}
    const count=Math.min(total-idx,Math.max(1,Math.floor((y-FLOOR-13)/14)));
    const h=count*14+12;
    p.drawRectangle({x:X,y:y-h,width:WIDTH,height:h,color:field,borderColor:border,borderWidth:.6});
    let left=X;
    for(let i=0;i<lines.length;i++){
     if(i>0)p.drawLine({start:{x:left,y},end:{x:left,y:y-h},thickness:.6,color:border});
     for(let j=0;j<count;j++){const v=lines[i][idx+j];if(v)write(v,i===0?strong:font,10,left+8,y-16-j*14);}
     left+=timelineWidths[i];
    }
    idx+=count;y-=h;
   }
  }
  y-=16;
 };
 chapter='01 / ROADBOOK';newPage();
 paragraph('Le roadbook de votre réception',display,29,39);
 paragraph(d.names,strong,14,22,gold);
 if(d.date)paragraph(dateText(d.date),strong,11,16);
 if(d.place)paragraph(d.place,font,11,16);
 paragraph('Récapitulatif de notre entretien · '+atParis,font,9,16,muted);
 paragraph('Ce document ne vaut ni devis, ni contrat, ni validation.',font,9,16,muted);
 y-=6;
 if(d.extras.length)labelRow('Convives supplémentaires',d.extras.map(v=>v.label+' '+v.value).join(' · '));
 const quickIds=new Set(['adults','children','providers','part3']);
 for(const [index,section] of d.sections.slice(0,2).entries()){
  if(!section.rows.length) continue;
  heading(section.title);
  const quick=index===0?section.rows.filter(r=>r.id&&quickIds.has(r.id)):[];
  if(quick.length)compactGuests(quick);
  const timed=section.rows.filter(r=>r.when!==undefined);
  if(timed.length)timelineRows(timed);
  for(const r of section.rows.filter(r=>r.when===undefined&&!quick.includes(r)))labelRow(r.label,r.value);
 }
 const menu=d.sections[2];
 if(menu?.rows.length){
  chapter='02 / EXPÉRIENCE CULINAIRE';newPage();
  paragraph('Votre expérience culinaire',display,29,39);
  paragraph(d.names,strong,14,22,gold);
  if(d.date)paragraph(dateText(d.date),strong,11,16);
  y-=9;heading(menu.title);
  for(const r of menu.rows)labelRow(r.label,r.value);
 }
 pages.forEach(({page,chapter},i)=>{
  p=page;
  write('LE CERCLE PROJECT  /  '+chapter.slice(5),strong,7,X,32,gold);
  const number=String(i+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0');
  write(number,font,8,W-X-font.widthOfTextAtSize(number,8),32,muted);
 });
 pdf.setTitle('Récapitulatif de notre entretien');pdf.setAuthor('Le Cercle Project');
 return pdf.save();
}
