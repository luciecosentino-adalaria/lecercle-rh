import {cocktailRoadAnswer,roadBrunchAnswer,snackRoadAnswer} from './book-timeline.ts';
import {nightBarSelected} from './event-menu.ts';

type Destination='road'|'culinary'|'review';
type Attention={id:string;label:string};
export type DossierAlertGroup={id:string;title:string;destination:Destination;items:Attention[]};
type Dossier={
 values:Record<string,string>;
 stage?:'signature'|'signed'|'ready';
 approvedAt?:string;
 guestSource?:{total?:number};planningSource?:{guests?:number;formula?:string};
 title?:string;custom?:boolean;tasting?:boolean;laboBirthday?:boolean;
};
const validDate=(x:string)=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x&&x>='2020-01-01'&&x<='2100-12-31';
const destinations:Record<Destination,string>={road:'Roadbook',culinary:'Expérience culinaire',review:'Validation et historique'};
export const dossierAlertDestination=(x:Destination)=>destinations[x];
export function dossierAlerts(d:Dossier):DossierAlertGroup[]{
 if(d.laboBirthday)return [];
 const v=d.values,defined=(k:string)=>!!v[k]?.trim(),groups:DossierAlertGroup[]=[];
 const group=(id:string,title:string,destination:Destination,pairs:[boolean,string,string][])=>{
  const items=pairs.flatMap(([missing,id,label])=>missing?[{id,label}]:[]);
  if(items.length)groups.push({id,title,destination,items});
 };
 const guests=(Number(v.adults||0)+Number(v.children||0)+Number(v.providers||0))||d.planningSource?.guests||d.guestSource?.total||0;
 group('booking',d.tasting?'Pour planifier la dégustation':'Informations essentielles','road',[
  [!validDate(v.date||''),'date',d.tasting?'Date de dégustation':'Date de la prestation'],
  [!defined('place'),'place',d.tasting?'Lieu de la dégustation':'Lieu de réception'],
  [!d.tasting&&!(guests>0),'guests','Nombre de convives'],
 ]);
 if(d.tasting)return groups;
 const currentFormula=v.formula?.trim();
 const formula=currentFormula&&currentFormula!=='À définir'?currentFormula:d.planningSource?.formula?.trim();
 const knownFormula=!!formula&&formula!=='À définir';
 group('menu','Choix culinaires à préciser','culinary',[
  [!d.custom&&!knownFormula&&!defined('customTitle')&&!defined('main')&&!defined('bites'),'formula','Formule ou menu'],
  [!!d.custom&&!defined('customTitle'),'customTitle','Nom de la prestation personnalisée'],
  [!!d.custom&&!defined('customDetails'),'customDetails','Contenu de la prestation personnalisée'],
 ]);
 group('timeline','Avant validation du déroulé','road',[
  [!defined('welcome'),'welcome',d.title?'Heure de début de prestation':'Heure de l’accueil'],
  [!d.title&&!defined('dinner'),'dinner','Heure d’entrée en salle'],
 ]);
 const needs=(active:boolean,label:string,fields:[string,string][])=>{
  const missing=fields.filter(([k])=>!defined(k));
  return [active&&missing.length>0,fields[0][0],label+' : '+missing.map(([,text])=>text).join(', ')] as [boolean,string,string];
 };
 group('selected','Pour les options choisies','road',[
  needs(snackRoadAnswer(v)==='Oui','Bar à goûter',[['snackBarTime','heure de début'],['snackBarPlace','lieu']]),
  needs(cocktailRoadAnswer(v)==='Oui','Cocktail en deux temps',[['cocktailDrinks','heure des boissons seules'],['cocktailDrinksPlace','lieu des boissons seules'],['cocktail','heure des boissons + pièces'],['cocktailPlace','lieu des boissons + pièces']]),
  needs(nightBarSelected(v),'Bar de nuit',[['night','heure de début'],['nightPlace','lieu']]),
  needs(roadBrunchAnswer(v)==='Oui','Brunch',[['brunchDate','date'],['brunchTime','heure de début'],['brunchPlace','lieu']]),
 ]);
 group('validation','Étape de validation','review',[[d.stage==='signed'&&!d.approvedAt,'client-approval','Accord client à recueillir']]);
 return groups;
}
