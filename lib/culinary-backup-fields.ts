import {activeServiceValues,serviceFields,snackBarAnswer} from './event-menu.ts';
import {culinary} from './portal-fields.ts';
import {chouxText} from './book-details.ts';
import {backupTemplateKey} from './backup-template-key';
export type CulinaryWidget = {name:string;label:string;page:number};
const fold=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const names:Record<string,string>={...Object.fromEntries(culinary.filter(f=>f.id!=='formula').map(f=>[f.id,f.label])),snackBarScheduled:'Bar à goûter'};
export function culinaryBackupFields(values:Record<string,string>,formula:string,widgets:CulinaryWidget[]=[]):Record<string,string|boolean>{
 values=activeServiceValues({...values,chouxFlavours:chouxText(values).replaceAll('\n',', '),snackBarScheduled:snackBarAnswer(values)==='Oui'?'Oui':'Non'},false,formula);
 const key=backupTemplateKey('culinary',formula),out:Record<string,string|boolean>={},notes=new Map<number,string[]>(),used=new Set<string>();
 const sig=['osmose','symbiose','fusion'].includes(key)||key.startsWith('brasero-');
 const veg=['flora','gaia','eden'].includes(key);
 const include=(id:string,page:number,item?:{from:number;to:number})=>{
  const v=values[id]?.trim();if(!v)return;used.add(id);
  for(const s of v.split(/[\n;]+/).map(x=>x.trim()).filter(Boolean)){
   const k=fold(s);if(!k)continue;
   const opts=widgets.filter(w=>/^choix_\d+$/.test(w.name)&&w.page===page&&fold(w.label)===k&&(!item||(Number(w.name.slice(6))>=item.from&&Number(w.name.slice(6))<=item.to)));
   if(opts.length===1)out[opts[0].name]=true;
  }
  const lines=notes.get(page)||[];lines.push(names[id]+': '+v);notes.set(page,lines);
 };
 const a=values.adults?.trim(),c=values.children?.trim(),p=values.providers?.trim();
 for(const [k,v] of [['adultes',a],['enfants',c],['prestataires',p],['lieu',values.place],['date_mariage',values.date?.replace(/^(\d{4})-(\d\d)-(\d\d)$/,'$3/$2/$1')]] as const)if(v?.trim())out[k]=v;
 if(a&&c&&p&&[a,c,p].every(n=>/^\d{1,4}$/.test(n)))out.total=String(+a + +c + +p);
 if(sig||veg){
  include('wine',2,{from:8,to:11});include('soft',2,{from:12,to:19});
  include('bites',3,{from:20,to:veg?34:39});include('station',veg?3:4,veg?{from:35,to:99}:undefined);
  include('starter',veg?4:5);include('main',veg?4:5);include('sides',veg?4:5);include('cheese',veg?5:6);include('dessert',veg?5:6);
 }else if(key==='bars-a-food'){include('station',2);include('bites',3);}
 else if(key==='welcome-party'){include('station',2);include('soft',3);}
 else if(['brunch-banquet','brunch-banquet-party','brunch-party','plateau-grazing'].includes(key)){include('brunch',2);if(key==='brunch-party'||key==='brunch-banquet-party')include('station',key==='brunch-party'?2:3);const beverages=key==='brunch-banquet-party'?4:3;include('soft',beverages);include('wine',beverages);}
 else if(key==='infini')for(const x of ['wine','soft','bites','station','starter','main','sides','cheese','dessert','brunch'])include(x,2,{from:0,to:0});
 const extra=serviceFields.filter(id=>(id!=='snackBarScheduled'||snackBarAnswer(values)==='Oui')&&names[id]&&values[id]?.trim()&&!used.has(id)).map(id=>names[id]+': '+values[id].trim());
 for(const [page,list] of notes)out['notes_'+page]=list.join('\n');
 if(extra.length)out.ajustements=extra.join('\n');
 return out;
}
