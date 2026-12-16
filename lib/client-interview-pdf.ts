import {PDFDocument,StandardFonts,rgb,type PDFFont} from 'pdf-lib';
import {clientExtraGuests,clientTimeline} from './client-roadbook-recap';
import {allFields,parts,starterPlanned} from './portal-fields';

type Snapshot={names:readonly string[];values:Record<string,string>;occasion?:string;starterIncluded?:boolean;guestSource?:{total?:number};planningSource?:{formula?:string}};
type Row={label:string;value:string};
export type ClientInterview={names:string,date:string,place:string,extras:Row[],sections:{title:string;rows:Row[]}[]};

const reception=['adults','children','providers','tableware','linen','decor','planB','council',...parts.map(f=>f.id)] as const;
const times=['mairie','mairiePlace','ceremony','ceremonyPlace','secularOnSite','photo','photoLocation','photosOnSite','welcome','welcomePlace','cocktail','cocktailPlace','stationTime','dinner','dinnerPlace','starterTime','mainTime','cheeseTime','cakeTime','dance','night','brunchTime','photographer','notes'] as const;
const food=['customTitle','customDetails','formula','soft','wine','bites','station','starter','main','sides','cheese','dessert','brunch','portions','diet'] as const;
const labels=new Map(allFields.map(f=>[f.id,f.label]));
const dateText=(iso:string)=>iso.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1');
const withoutGeneric=(v:string)=>v==='À définir'?'':v;

export function buildClientInterview(d:Snapshot):ClientInterview{
 // Never forward the original object or enumerate all dossier fields; only
 // fields already intended for the couple enter this export.
 const v=Object.fromEntries(['date','place',...reception,...times,...food].map(k=>[k,d.values[k]?.trim()||'']));
 const wedding=!d.occasion||d.occasion==='Mariage';
 if(!wedding)for(const k of ['council','mairie','mairiePlace','ceremony','ceremonyPlace','secularOnSite','dance'])delete v[k];
 v.formula=withoutGeneric(v.formula||'');
 const extra=clientExtraGuests(v,d.guestSource?.total);
 const extraIds=new Set(extra.map(x=>x.id));
 const rows=(keys:readonly string[])=>keys.filter(k=>v[k]).map(k=>({label:labels.get(k)??k,value:k==='council'?dateText(v[k]):v[k]}));
 const receptionRows=rows(reception.filter(k=>!extraIds.has(k)));
 if(!['adults','children','providers','part3'].some(k=>v[k])&&Number.isInteger(d.guestSource?.total)&&d.guestSource!.total!>0)receptionRows.unshift({label:'Nombre de convives prévu',value:String(d.guestSource!.total)});
 const timeline=clientTimeline(v,{wedding,starter:!!d.starterIncluded||starterPlanned(v,d.planningSource?.formula)});
 return {
  names:d.names.map(n=>n.trim()).filter(Boolean).join(' & ')||'Votre réception',
  date:v.date,place:v.place,
  extras:extra.map(e=>({label:e.label,value:'+'+e.extra+' ('+e.total+' au total)'})),
  sections:[
   {title:'Votre réception',rows:receptionRows},
   {title:'Le déroulé de la journée',rows:[...timeline.map(s=>({label:s.label,value:[s.when?.replace(':',' h '),s.place].filter(Boolean).join(' · ')})),...rows(['photographer','notes'])]},
   {title:'Boissons et restauration',rows:rows(food.filter(k=>k!=='formula'||v.formula!=='Sur mesure'||!v.customTitle))},
  ],
 };
}
export function clientInterviewFilename(d:ClientInterview){
 const part=d.names.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100)||'Votre-reception';
 return 'Recapitulatif-entretien-'+part+(/^\d{4}-\d{2}-\d{2}$/.test(d.date)?'-'+d.date:'')+'.pdf';
}

const ink=rgb(.094,.094,.09),gold=rgb(.76,.70,.41),cream=rgb(.96,.945,.9),muted=rgb(.83,.81,.76);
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
 const [display,font,strong]=await Promise.all([pdf.embedFont(StandardFonts.TimesRomanBold),pdf.embedFont(StandardFonts.Helvetica),pdf.embedFont(StandardFonts.HelveticaBold)]);
 const atParis=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'}).format(at);
 const W=595.28,H=841.89,X=47,FLOOR=69,WIDTH=W-2*X;
 const makePage=()=>{
  const p=pdf.addPage([W,H]);
  p.drawRectangle({x:0,y:0,width:W,height:H,color:ink});
  p.drawRectangle({x:X,y:H-57,width:25,height:2,color:gold});
  p.drawText('LE CERCLE PROJECT', {x:X+35,y:H-60,size:10,font:strong,color:gold});
  p.drawLine({start:{x:X,y:49},end:{x:W-X,y:49},thickness:.5,color:gold});
  p.drawText('Votre réception · Récapitulatif du '+atParis,{x:X,y:34,size:8,font,color:muted});
  return p;
 };
 let p=makePage(),y=H-105;
 const line=(t:string,f:PDFFont,size:number,color=cream)=>{p.drawText(printable(t,f),{x:X,y,size,font:f,color});};
 const need=(h:number)=>{if(y-h<FLOOR){p=makePage();y=H-97;}};
 const paragraph=(value:string,f=font,size=10,leading=15,color=cream)=>{
  for(const t of wrap(value,f,size,WIDTH)){need(leading);line(t,f,size,color);y-=leading;}
 };
 const heading=(t:string)=>{need(75);y-=9;line(t,display,20,gold);y-=14;p.drawLine({start:{x:X,y},end:{x:W-X,y},thickness:.45,color:gold});y-=22;};
 const row=(v:Row)=>{need(47);paragraph(v.label,strong,9,13,gold);paragraph(v.value);y-=7;};
 paragraph('RÉCAPITULATIF DE NOTRE ENTRETIEN',strong,10,39,gold);
 paragraph(d.names,display,32,37);y-=4;
 if(d.date)paragraph(dateText(d.date),strong,12,17);
 if(d.place)paragraph(d.place,font,11,16);
 y-=10;paragraph('Ce document récapitule les informations notées ensemble. Il ne vaut ni devis, ni contrat, ni validation.',font,9,13,muted);
 if(d.extras.length){heading('Convives supplémentaires');d.extras.forEach(row);}
 for(const s of d.sections){if(s.rows.length){heading(s.title);s.rows.forEach(row);}}
 const pages=pdf.getPages();
 pages.forEach((page,i)=>page.drawText(String(i+1)+' / '+String(pages.length),{x:W-X-26,y:34,size:8,font,color:muted}));
 pdf.setTitle('Récapitulatif de notre entretien');pdf.setAuthor('Le Cercle Project');
 return pdf.save();
}
