import {bookHours} from './book-details.ts';
import {brunchInterviewAnswer} from './event-menu.ts';

type Values=Record<string,string>;
type Stage={id:string;title:string;fields:readonly string[];detail?:string;wedding?:boolean};
const basic=(id:string,title:string,place:string,rest:string[]=[],wedding=false):Stage=>({id,title,fields:[id,id+'End',place,...rest],wedding});
export const animations=[
 basic('stationTime','Animation culinaire 1','stationPlace',['stationName']),
 basic('stationTime2','Animation culinaire 2','stationPlace2',['stationName2']),
 basic('stationTime3','Animation culinaire 3','stationPlace3',['stationName3']),
] as const;
export const roadTimelineStages:readonly Stage[]=[
 basic('mairie','Mairie','mairiePlace',[],true),
 basic('welcome','Welcomer · accueil des invités','welcomePlace',['welcomeDate','welcomeEndDate']),
 basic('snackBarTime','Bar à goûter','snackBarPlace',['snackBarScheduled']),
 basic('ceremony','Cérémonie laïque','ceremonyPlace',['secularOnSite'],true),
 basic('photo','Photos','photoLocation',['photographer','photosOnSite']),
 basic('cocktail','Cocktail','cocktailPlace',['cocktailTwoSteps']),
 basic('cocktailDrinks','Cocktail · boissons seules','cocktailDrinksPlace'),
 ...animations,
 basic('dinner','Entrée en salle','dinnerPlace',['festiveEntrance']),
 basic('amuseTime','Mise en bouche','amusePlace'),
 basic('starterTime','Entrée','starterPlace'),
 basic('mainTime','Plat','mainPlace'),
 basic('cheeseTime','Fromage','cheesePlace'),
 basic('trouNormandTime','Trou normand','trouNormandPlace'),
 basic('cakeTime','Gâteau','cakePlace'),
 basic('dance','Ouverture de bal','dancePlace',[],true),
 basic('night','Bar de nuit','nightPlace'),
 {id:'serviceFinishTime',title:'Fin de prestation',fields:['serviceFinishTime']},
 basic('brunchTime','Brunch','brunchPlace',['brunchDate','brunchInterview']),
];
export const timelineFieldIds=[...new Set(roadTimelineStages.flatMap(s=>s.fields))];
export const weddingTimelineIds=roadTimelineStages.filter(x=>x.wedding).flatMap(x=>x.fields);
export const roadTimelineChoiceOptions:Record<string,readonly string[]>={snackBarScheduled:['Oui','Non'],cocktailTwoSteps:['Oui','Non'],festiveEntrance:['Oui','Non']};
const has=(v:Values,keys:readonly string[])=>keys.some(k=>!!v[k]?.trim());
export function roadBrunchAnswer(v:Values){
 return v.brunchInterview==='Non'?'Non':(brunchInterviewAnswer(v)==='Oui'||has(v,['brunchTime','brunchTimeEnd','brunchPlace','brunchDate']))?'Oui':'';
}
const answer=(v:Values,key:string,keys:string[])=>v[key]==='Non'?'Non':v[key]==='Oui'||has(v,keys)?'Oui':'';
export const cocktailRoadAnswer=(v:Values)=>answer(v,'cocktailTwoSteps',['cocktailDrinks','cocktailDrinksEnd','cocktailDrinksPlace']);
export const snackRoadAnswer=(v:Values)=>answer(v,'snackBarScheduled',['snackBarTime','snackBarTimeEnd','snackBarPlace']);
export function animationLimit(formula:string|undefined){
 const f=(formula||'').trim().toLowerCase();
 return f==='osmose'?1:f==='symbiose'?2:f==='infini'?3:1;
}
const slotPresent=(v:Values,s:Stage)=>has(v,s.fields);
export function animationSlotAllowed(key:string,v:Values,formula?:string){
 const i=animations.findIndex(a=>a.fields.includes(key));
 return i<0||i<animationLimit(formula)||slotPresent(v,animations[i]);
}
const startingFields=(s:Stage)=>s.fields.slice(0,3);
const find=(id:string)=>roadTimelineStages.find(t=>t.id===id)!;
export function roadTimelineRows(v:Values,opts:{wedding:boolean;starter:boolean;formula?:string}){
 const two=cocktailRoadAnswer(v)==='Oui';
 return roadTimelineStages.flatMap((s):Stage[]=>{
  if(s.wedding&&!opts.wedding)return [];
  if(s.id==='starterTime'&&!opts.starter&&!has(v,s.fields))return [];
  if(s.id==='snackBarTime')return [{...s,fields:['snackBarScheduled',...(snackRoadAnswer(v)==='Oui'?startingFields(s):[])]}];
  if(s.id==='welcome')return [{...s,title:opts.wedding?s.title:'Début de prestation ou livraison',fields:['welcomeDate','welcome','welcomeEndDate','welcomeEnd','welcomePlace']}];
  if(s.id==='cocktailDrinks')return [];
  if(s.id==='cocktail'){
   const order:Stage[]=[{...s,id:'cocktailMode',title:'Cocktail',fields:['cocktailTwoSteps']}];
   return [...order,...(two?[find('cocktailDrinks')]:[]),{...s,title:two?'Cocktail · boissons + pièces':'Horaires du cocktail',fields:startingFields(s)}];
  }
  const i=animations.findIndex(stage=>stage.id===s.id);
  if(i>=0){if(!animationSlotAllowed(s.id,v,opts.formula))return [];return [{...s,fields:[s.fields[3],...startingFields(s)]}];}
  if(s.id==='brunchTime')return [{...s,fields:['brunchInterview',...(roadBrunchAnswer(v)==='Oui'?['brunchDate',...startingFields(s)]:[])]}];
  return [s];
 });
}

const textDate=(v:string|undefined)=>v?.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1')||'';
export const timelineDateText=textDate;
export function timelineHours(v:Values,id:string,french=false){
 const h=bookHours(v,id,french);
 const time=(value:string|undefined)=>french?value?.replace(':',' h '):value;
 if(id==='brunchTime'&&v.brunchDate)return [textDate(v.brunchDate),h].filter(Boolean).join(' · ');
 if(id!=='welcome'||!v.welcomeDate&&!v.welcomeEndDate)return h;
 const start=[textDate(v.welcomeDate),time(v.welcome)].filter(Boolean).join(' ');
 const end=[textDate(v.welcomeEndDate),time(v.welcomeEnd)].filter(Boolean).join(' ');
 return start&&end?start+' – '+end:start||(end?'Fin : '+end:'');
}
export function timelinePlace(v:Values,id:string){
 const stage=roadTimelineStages.find(s=>s.id===id);
 if(!stage||!stage.fields[2])return '';
 return v[stage.fields[2]]?.trim()||(id==='photo'&&v.photosOnSite==='Oui'||id==='ceremony'&&v.secularOnSite==='Oui'?'Sur le lieu de réception':'');
}
export function timelineDetail(v:Values,id:string){
 const index=animations.findIndex(s=>s.id===id);
 if(index>=0)return v[animations[index].fields[3]]?.trim()||v.station?.split(/\r?\n/)[index]?.trim()||'';
 return id==='dinner'&&v.festiveEntrance?'Entrée festive : '+v.festiveEntrance:'';
}
export const teamTimelineLabels:Record<string,string>={
 mairie:'Mairie',welcome:'Accueil',snackBarTime:'Bar à goûter',ceremony:'Cérémonie',photo:'Photos',cocktailDrinks:'Cocktail · boissons seules',cocktail:'Cocktail',stationTime:'Animation',stationTime2:'Animation culinaire 2',stationTime3:'Animation culinaire 3',dinner:'Dîner',amuseTime:'Mise en bouche',starterTime:'Entrée',mainTime:'Plat',cheeseTime:'Fromage',trouNormandTime:'Trou normand',cakeTime:'Dessert',dance:'Bal',night:'Bar de nuit',serviceFinishTime:'Fin de prestation',brunchTime:'Brunch',
};
