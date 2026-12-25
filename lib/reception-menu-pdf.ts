import {PDFDocument,StandardFonts,rgb,type PDFFont} from 'pdf-lib';
import type {ReceptionMenu} from './reception-menu.ts';

const ink=rgb(.16,.14,.12),gold=rgb(.51,.39,.2);
const safe=(v:string,font:PDFFont)=>Array.from(v.normalize('NFC'),c=>{try{font.encodeText(c);return c}catch{return ' '}}).join('');
function wrap(txt:string,font:PDFFont,size:number,width:number){
 const rows:string[]=[];
 let row='';
 for(const word of safe(txt,font).trim().split(/\s+/u)){
  const next=row?row+' '+word:word;
  if(font.widthOfTextAtSize(next,size)<=width){row=next;continue;}
  if(row)rows.push(row);
  row='';
  for(const char of word){
   if(row&&font.widthOfTextAtSize(row+char,size)>width){rows.push(row);row='';}
   row+=char;
  }
 }
 if(row)rows.push(row);
 return rows;
}

export async function renderReceptionMenu(menu:ReceptionMenu,draft=false){
 if(!draft&&!menu.sections.length)throw Error('Aucun plat ou dessert n’est renseigné dans ce menu.');
 const pdf=await PDFDocument.create();
 pdf.setTitle(draft?'Menu de réception (brouillon)':'Menu de réception');pdf.setAuthor('Le Cercle Project');
 const [main,label,subtitle]=await Promise.all([pdf.embedFont(StandardFonts.TimesRoman),pdf.embedFont(StandardFonts.HelveticaBold),pdf.embedFont(StandardFonts.TimesRomanItalic)]);
 const width=595.28,height=841.89;
 let page=pdf.addPage([width,height]),y=0;
 const draw=(text:string,font:PDFFont,size:number,at:number,color=ink)=>{
  const encoded=safe(text,font);if(!encoded.trim())return;
  page.drawText(encoded,{x:(width-font.widthOfTextAtSize(encoded,size))/2,y:at,size,font,color});
 };
 function heading(first:boolean){
  page.drawRectangle({x:34,y:34,width:width-68,height:height-68,borderColor:gold,borderWidth:.55});
  page.drawRectangle({x:40,y:40,width:width-80,height:height-80,borderColor:gold,borderWidth:.23});
  draw('LE CERCLE PROJECT',label,8,height-78,gold);
  if(draft)draw('BROUILLON · MENU NON VALIDÉ',label,9,height-97);
  draw(first?'Menu':'Menu · suite',main,first?44:25,height-(first?133:116));
  let at=height-(first?167:142);
  for(const name of wrap(menu.names,subtitle,first?21:15,width-136)){draw(name,subtitle,first?21:15,at);at-=first?24:18;}
  if(/^\d{4}-\d{2}-\d{2}$/.test(menu.date)){
   const instant=new Date(menu.date+'T12:00:00Z');
   if(!Number.isNaN(instant.getTime())){draw(instant.toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}),main,11,at-2,gold);at-=19;}
  }
  page.drawLine({start:{x:width/2-26,y:at-6},end:{x:width/2+26,y:at-6},thickness:.5,color:gold});
  y=at-40;
 }
 heading(true);
 if(draft&&!menu.sections.length)draw('Aucun choix culinaire renseigné pour le moment.',subtitle,13,y);
 const newPage=()=>{page=pdf.addPage([width,height]);heading(false);};
 for(const section of menu.sections){
  const blocks=section.items.map(s=>wrap(s,main,13,width-135)).filter(b=>b.length);
  const heightNeeded=26+blocks.reduce((h,b)=>h+b.length*16+3,0);
  if(y-heightNeeded<64&&(heightNeeded<525||y<215))newPage();
  draw(section.title.toLocaleUpperCase('fr-FR'),label,10,y,gold);y-=21;
  for(const block of blocks){
   for(const line of block){
    if(y<66){newPage();draw(section.title.toLocaleUpperCase('fr-FR')+' · SUITE',label,10,y,gold);y-=21;}
    draw(line,main,13,y);y-=16;
   }
   y-=3;
  }
  y-=14;
 }
 if(pdf.getPageCount()>1)pdf.getPages().forEach((p,i)=>{
  const number=String(i+1);p.drawText(number,{x:(width-main.widthOfTextAtSize(number,9))/2,y:52,font:main,size:9,color:gold});
 });
 return pdf.save();
}
