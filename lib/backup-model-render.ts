import {chouxText} from './book-details.ts';
import {PDFDocument,decodePDFRawStream,PDFRawStream,PDFCheckBox,PDFName,PDFString,PDFHexString,PDFTextField,StandardFonts,rgb,type PDFFont} from 'pdf-lib';
import {backupFormula,backupTemplateKey,type BackupKind} from './backup-template-key';
import {clientExtraGuests} from './client-roadbook-recap';
import {culinaryBackupFields,type CulinaryWidget} from './culinary-backup-fields';
import {guestTotal,partyName,roadbookModelFields,type ModelSnapshot} from './roadbook-model-fields';

const bg=rgb(.094,.094,.09),gold=rgb(.725,.675,.384),cream=rgb(.957,.945,.914),fill=rgb(.16,.157,.125);
const asciiVisible=(font:PDFFont,s:string)=>[...s.normalize('NFC').replace(/\r\n?/g,'\n')].map(c=>{
 if(c==='\n')return c;
 if(/\s/.test(c))return ' ';
 try{font.encodeText(c);return c}catch{return '['+c.codePointAt(0)!.toString(16).toUpperCase()+']'}
}).join('');
const wrap=(font:PDFFont,s:string,size:number,width:number)=>{
 const all:string[]=[];
 for(const raw of s.split('\n')){
  let line='';
  for(const word of raw.trim().split(/\s+/)){
   const combined=line?line+' '+word:word;
   if(font.widthOfTextAtSize(combined,size)<=width){line=combined;continue}
   if(line)all.push(line);
   line='';
   for(const c of word){if(line&&font.widthOfTextAtSize(line+c,size)>width){all.push(line);line=''}line+=c}
  }
  all.push(line);
 }
 return all;
};
function tooltip(field:{acroField:{dict:{lookup:(key:PDFName)=>unknown}};getName:()=>string}){
 const value=field.acroField.dict.lookup(PDFName.of('TU'));
 return value instanceof PDFString||value instanceof PDFHexString?value.decodeText():field.getName();
}
const categories=[['wine','Boissons / cocktail de vin'],['soft','Boissons sans alcool'],['bites','Pièces cocktail'],['station','Animation culinaire'],['starter','Entrée'],['main','Plat'],['sides','Accompagnements'],['cheese','Fromages'],['dessert','Dessert'],['brunch','Brunch'],['portions','Quantités et options'],['diet','Régimes et allergies'],['customTitle','Intitulé personnalisé'],['customDetails','Prestation personnalisée']] as const;

async function genericCulinary(formula:string){
 const doc=await PDFDocument.create(),form=doc.getForm();
 const font=await doc.embedFont(StandardFonts.Helvetica),display=await doc.embedFont(StandardFonts.TimesRomanBold);
 for(let i=0;i<2;i++){
  const p=doc.addPage([595.28,841.89]);
  p.drawRectangle({x:0,y:0,width:p.getWidth(),height:p.getHeight(),color:bg});
  p.drawText('LE CERCLE-PROJECT   /   EXPÉRIENCE CULINAIRE',{x:42,y:795,size:10,color:gold,font});
  p.drawText(i?'Choix et précisions':'Fiche de prestation',{x:42,y:735,size:26,color:cream,font:display});
  const title=wrap(font,asciiVisible(font,formula),10,510).slice(0,2);
  title.forEach((v,j)=>p.drawText(v,{x:42,y:709-13*j,size:10,font,color:gold}));
  p.drawText('Formule sans fiche prédéfinie : compléter selon le devis.',{x:42,y:673,size:9,font,color:cream});
  p.drawLine({start:{x:42,y:42},end:{x:553,y:42},color:gold,thickness:.5});
  const entries=i===0?[['maries','Participants'],['date_mariage','Date de la prestation'],['lieu','Lieu'],['adultes','Adultes'],['enfants','Enfants'],['prestataires','Prestataires'],['total','Total connu'],...categories.slice(0,5)]:categories.slice(5);
  for(const [j,[name,label]] of entries.entries()){
   const baseY=638-j*47;
   p.drawText(label,{x:42,y:baseY,size:9,font,color:cream});
   const field=form.createTextField(name);field.enableMultiline();
   field.addToPage(p,{x:42,y:baseY-33,width:511,height:27,textColor:cream,borderColor:gold,backgroundColor:fill,borderWidth:.5,font});
  }
 }
 return doc;
}

export async function blankCulinaryModel(formula:string){
 return (await genericCulinary(formula)).save();
}

// The installed Roadbook v3 is private. Relocate its existing widget and
// the two exact ReportLab drawing operations, without overwriting fields.
function placeCeremonyCheckbox(doc:PDFDocument){
 const form=doc.getForm(),page=doc.getPages()[2];
 const box=form.getFieldMaybe('t_ceremonie_laique_sur_site');
 const hour=form.getFieldMaybe('t_03_h');
 if(!page||!(box instanceof PDFCheckBox)||!(hour instanceof PDFTextField))return;
 const [widget]=box.acroField.getWidgets(), [row]=hour.acroField.getWidgets();
 const contents=page.node.Contents();
 if(!widget||!row||!(contents instanceof PDFRawStream))return;
 const src=decodePDFRawStream(contents).decode();
 const raw=Array.from(src,byte=>String.fromCharCode(byte)).join('');
 const oldBox='n 42.35 151.35 12.3 12.3 re B*';
 const oldLabel=/BT 1 0 0 1 63 154 Tm ([^\r\n]+)\(C\\002r\\002monie la\\015que sur le lieu de r\\002ception\) Tj T\* ET/;
 if(!raw.includes(oldBox)||!oldLabel.test(raw))return;
 const r=row.getRectangle(),w=widget.getRectangle();
 const x=104,y=r.y+(r.height-w.height)/2;
 const next=raw.replace(oldBox,'n '+(x+.35)+' '+(y+.35)+' 12.3 12.3 re B*')
  .replace(oldLabel,()=>String.raw`BT 1 0 0 1 121 ${r.y+6} Tm /F2+0 7 Tf 8.4 TL (La\015que sur place) Tj T* ET`);
 page.node.set(PDFName.of('Contents'),doc.context.register(doc.context.flateStream(Uint8Array.from(next,c=>c.charCodeAt(0)))));
 widget.setRectangle({...w,x,y});
}

export async function renderBackupModel(template:ArrayBuffer|undefined,d:ModelSnapshot,{at,local=false,kind}:{at:Date;local?:boolean;kind:BackupKind}){
 const formula=backupFormula(d);
 const doc=template?await PDFDocument.load(template):kind==='culinary'&&backupTemplateKey(kind,formula)==='culinary-generic'?await genericCulinary(formula):undefined;
 if(!doc)throw Error('Modèle PDF indisponible.');
 const font=await doc.embedFont(StandardFonts.Helvetica),display=await doc.embedFont(StandardFonts.TimesRomanBold),form=doc.getForm();
 const widgets:CulinaryWidget[]=[];
 const pages=new Map(doc.getPages().map((p,i)=>[p.ref.toString(),i+1]));
 for(const f of form.getFields()){
  if(f instanceof PDFCheckBox){
   const ref=f.acroField.getWidgets()[0]?.P();
   if(ref)widgets.push({name:f.getName(),label:tooltip(f),page:pages.get(ref.toString())??0});
  }
 }
 const fieldValues:Record<string,string|boolean>=kind==='roadbook'?roadbookModelFields(d,at):template
  ?{...culinaryBackupFields(d.values,formula,widgets),maries:partyName(d),total:guestTotal(d)}
  :{...Object.fromEntries(categories.map(([k])=>[k,k==='dessert'?[d.values[k],chouxText(d.values)&&'Arômes des choux : '+chouxText(d.values).replaceAll('\n',', ')].filter(Boolean).join(' · '):d.values[k]||''])),...culinaryBackupFields(d.values,formula),maries:partyName(d),total:guestTotal(d)};
 if(kind==='culinary'&&!template)delete fieldValues.ajustements;
 const extra:[string,string][]=[];
 for(const [name,value] of Object.entries(fieldValues)){
  if(!value)continue;
  const field=form.getFieldMaybe(name);
  if(field instanceof PDFCheckBox&&value===true){field.check();continue}
  if(typeof value!=='string')continue;
  if(!(field instanceof PDFTextField))throw Error('Champ introuvable dans le modèle : '+name);
  const text=asciiVisible(font,value.trim()),mult=field.isMultiline(),rect=field.acroField.getWidgets()[0]?.getRectangle();
  if(!rect)throw Error('Champ sans zone de saisie : '+name);
  const payload=mult?text:text.replace(/\n+/g,' · ');
  const fit=(size:number)=>mult?wrap(font,payload,size,rect.width-9).length*size*1.35<=rect.height-3:font.widthOfTextAtSize(payload,size)<=rect.width-8;
  const size=[9,8,7.5].find(fit);
  const label=tooltip(field);
  if(!size||payload.length>(field.getMaxLength()??Infinity)){
   field.setFontSize(8);field.setText('Voir les compléments de sauvegarde.');
   extra.push([label,value]);
  }else{
   field.setFontSize(size);field.setText(payload);
  }
 }
 if(kind==='roadbook')placeCeremonyCheckbox(doc);
 form.updateFieldAppearances(font);
 const extras=clientExtraGuests(d.values,d.guestSource?.total);
 if(extras.length){
  const first=doc.getPage(0);
  const items=extras.map(e=>e.label+' +'+e.extra).join(' · ');
  if(kind==='roadbook'){
   // Roadbook v3: use the gap below the head-count widgets and above the
   // « Prestations prévues » label; never move or paint over a widget.
   const total=form.getTextField('m_total').acroField.getWidgets()[0].getRectangle();
   const title='Convives supplémentaires : ';
   const x=42,w=511,h=15,y=total.y-h-2.5;
   const safe=asciiVisible(font,items);
   const full=(size:number)=>font.widthOfTextAtSize(title+safe,size)<=w-16;
   const size=[9,8,7.5].find(full)??7.5;
   const text=full(size)?safe:'Voir les compléments de sauvegarde.';
   if(!full(size))extra.push(['Convives supplémentaires',extras.map(e=>e.label+' : +'+e.extra+' ('+e.total+' au total)').join('\n')]);
   first.drawRectangle({x,y,width:w,height:h,color:fill,borderColor:gold,borderWidth:.55});
   first.drawText(title,{x:x+8,y:y+4.5,size,font,color:gold});
   first.drawText(text,{x:x+8+font.widthOfTextAtSize(title,size),y:y+4.5,size,font,color:cream});
  }else{
  const layout=template?{x:245,y:425,w:479,h:42,rows:3}:{x:42,y:646,w:511,h:25,rows:2};
  const full=(size:number)=>wrap(font,asciiVisible(font,items),size,layout.w-16);
  const size=[9,8,7.5].find(n=>full(n).length<=layout.rows)??7.5;
  let lines=full(size);
  if(lines.length>layout.rows){
   lines=[...lines.slice(0,layout.rows-1),'Suite dans les compléments de sauvegarde.'];
   extra.push(['Convives supplémentaires',extras.map(e=>e.label+' : +'+e.extra+' ('+e.total+' au total)').join('\n')]);
  }
  first.drawRectangle({x:layout.x,y:layout.y,width:layout.w,height:layout.h,color:fill,borderColor:gold,borderWidth:.55});
  const titleY=layout.y+layout.h-(lines.length===1&&layout.rows===3?15:8);
  const firstLineY=titleY-(lines.length===1?10:8);
  first.drawText('Convives supplémentaires',{x:layout.x+8,y:titleY,size:8,font,color:gold});
  lines.forEach((line,i)=>first.drawText(line,{x:layout.x+8,y:firstLineY-i*8,size,font,color:cream}));
  }
 }
 const atParis=new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'medium',timeZone:'Europe/Paris'}).format(at);
 // All copies remain editable offline but do not validate or alter the website.
 for(const p of doc.getPages()){
  const landscape=p.getWidth()>p.getHeight();
  if(!landscape)p.drawText('LE CERCLE-PROJECT  /  COPIE DE SECOURS CONFIDENTIELLE',{x:42,y:p.getHeight()-18,size:7.8,font,color:gold});
  p.drawText(asciiVisible(font,(landscape?'COPIE CONFIDENTIELLE · ':'')+(local?'NON ENREGISTRÉE SUR LE SITE':'VERSION ENREGISTRÉE SUR LE SITE')+'  ·  '+atParis+' (Paris)  ·  Rév. '+d.rev+'  ·  Ne vaut pas accord.'),{x:42,y:p.getHeight()-(landscape?15:30),size:7.5,font,color:local?rgb(1,.70,.54):cream});
 }
 if(kind==='roadbook'&&d.serviceNote?.trim())extra.push(['Note de service interne · réservée aux équipes',d.serviceNote.trim()]);
 if(extra.length){
  let page=doc.addPage([595.28,841.89]),cursor=0;
  const reset=(continuation=false)=>{
   if(continuation)page=doc.addPage([595.28,841.89]);
   page.drawRectangle({x:0,y:0,width:page.getWidth(),height:page.getHeight(),color:bg});
   page.drawText(local?'COPIE LOCALE NON ENREGISTRÉE':'COPIE DE SECOURS CONFIDENTIELLE',{x:42,y:797,size:8,color:gold,font});
   page.drawText('Compléments de sauvegarde',{x:42,y:752,size:27,color:cream,font:display});
   page.drawText(asciiVisible(font,'Usage interne · ne pas transmettre aux mariés'),{x:42,y:724,size:10,color:gold,font});
   cursor=690;
  };
  reset();
  for(const [label,value] of extra){
   if(cursor<105)reset(true);
   page.drawText(asciiVisible(font,label),{x:42,y:cursor,size:10,color:gold,font});
   cursor-=19;
   for(const line of wrap(font,asciiVisible(font,value),10,505)){
    if(cursor<55)reset(true);
    page.drawText(line,{x:42,y:cursor,size:10,color:cream,font});cursor-=14;
   }
   cursor-=13;
  }
 }
 doc.setTitle(kind==='roadbook'?'Roadbook mariage · copie de secours':'Expérience culinaire · copie de secours');
 return doc.save({updateFieldAppearances:false});
}
