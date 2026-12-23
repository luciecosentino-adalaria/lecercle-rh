import {activeServiceValues,cocktailSelection,chopLines} from './event-menu.ts';
import {chouxText} from './book-details.ts';

type Snapshot={names:readonly string[];values:Record<string,string>;occasion?:string;tasting?:boolean;laboBirthday?:boolean;status?:string;stage?:string;approvedAt?:string;planToReview?:boolean;reopened?:boolean;proposals?:{status:string}[];planningSource?:{formula?:string}};
export type ReceptionMenu={names:string;date:string;sections:{title:string;items:string[]}[]};
const plain=(v:string)=>v.trim().replace(/\s+/gu,' ');
const items=(...rows:(string|undefined)[])=>[...new Set(rows.flatMap(r=>chopLines(r)).map(plain).filter(Boolean))];

export function buildReceptionMenu(d:Snapshot):ReceptionMenu{
 const v=activeServiceValues(d.values,false,d.planningSource?.formula);
 const dessert=items(v.dessertByCouple==='Oui'?undefined:v.dessert);
 const dessertItems=dessert.length?items(...dessert,v.dessertFlavour,v.macaronFlavours,chouxText(v).replaceAll('\n',', ')):items(v.dessertFlavour);
 const sections=[
  {title:'Cocktail',items:items(...cocktailSelection(v),v.station)},
  {title:'Mise en bouche',items:items(v.optionalAmuse)},
  {title:'Entrée',items:items(v.starter,v.optionalStarter)},
  {title:'Plat',items:items(v.main,v.sides)},
  {title:'Fromage',items:items(v.cheese,v.veganCheese==='Oui'?'Fauxmage végan':undefined)},
  {title:'Dessert',items:dessertItems},
  {title:'Brunch',items:items(v.brunch)},
 ];
 return {names:d.names.map(plain).filter(Boolean).join(' & '),date:v.date||'',sections:sections.filter(s=>s.items.length)};
}

export function receptionMenuCanPreview(d:Snapshot){
 return !d.tasting&&!d.laboBirthday&&(!d.occasion||d.occasion==='Mariage')&&d.status!=='archived';
}

export function receptionMenuAvailable(d:Snapshot){
 return receptionMenuCanPreview(d)&&!d.reopened&&!d.proposals?.some(p=>p.status==='open')&&
  !!(d.approvedAt||d.stage==='ready')&&buildReceptionMenu(d).sections.length>0;
}

export function receptionMenuFilename(menu:ReceptionMenu,draft=false){
 const names=menu.names.normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100);
 return (draft?'Menu-Brouillon-':'Menu-')+(names||'Le-Cercle')+(/^\d{4}-\d{2}-\d{2}$/.test(menu.date)?'-'+menu.date:'')+'.pdf';
}
