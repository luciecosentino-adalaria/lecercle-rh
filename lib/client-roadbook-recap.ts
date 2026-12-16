export type RecapStep={id:string;label:string;when:string;place:string};
const normalize=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function photosOnReceptionSite(v:Record<string,string>){
 if(v.photosOnSite==='Oui')return true;
 const photos=normalize(v.photoLocation||''),reception=normalize(v.place||'');
 return !!photos&&(photos===reception||['sur site','sur place','lieu de reception','sur le lieu de reception'].includes(photos));
}
export function clientTimeline(v:Record<string,string>,opts:{wedding:boolean;starter:boolean}){
 const atVenue=photosOnReceptionSite(v),showCeremony=v.secularOnSite==='Oui';
 const photo=['photo','Photos',v.photoLocation|| (atVenue?'Sur le lieu de réception':'')];
 const welcome=['welcome',opts.wedding?'Accueil des invités':'Début de prestation',v.welcomePlace];
 const steps=[
  ...(opts.wedding?[
   ['mairie','Mairie',v.mairiePlace],
   ['ceremony',showCeremony?'Cérémonie laïque':'Cérémonie',v.ceremonyPlace||(showCeremony?'Sur le lieu de réception':'')],
  ]:[]),
  ...(atVenue?[welcome,photo]:[photo,welcome]),
  ['cocktail','Cocktail',v.cocktailPlace],['stationTime','Animation culinaire',''],
  ['dinner','Entrée en salle',v.dinnerPlace],...(opts.starter?[['starterTime','Service de l’entrée','']]:[]),
  ['mainTime','Service du plat',''],['cheeseTime','Service du fromage',''],['cakeTime','Dessert / gâteau',''],
  ...(opts.wedding?[['dance','Ouverture du bal','']]:[]),['night','Bar de nuit',''],['brunchTime','Brunch',''],
 ] as string[][];
 return steps.map(([id,label,place])=>({id,label,when:v[id]||'',place:place||''})).filter(s=>s.when||s.place);
}
