import {validBookDate} from './book-date.ts';
import {culinary} from './portal-fields.ts';
import {activeServiceValues} from './event-menu.ts';
import type {PortalState} from './portal';
import type {Dossier} from './portal';

// Explicit projection: no raw dossier or team state, personal contact/guest
// details, contract, budget, payment, internal notes, or access token.
const culinaryIds=new Set(('customTitle customDetails personalizedFormula optionalMain optionalSides globalDiet formula dietInterview nightInterview brunchInterview snackBarNotes bites station starter starterOptionEnabled optionalStarter amuseOptionEnabled optionalAmuse main sides cheese dessert chouxFlavours brunch brunchType portions welcomeFountains wine soft extraFountains drinkOptions wineColours dinnerWineColours extraFountainOrders mojitoFlavour welcomeLemonadeStyle cocktailLemonadeStyle champenoiseFlavour welcomeTeaFlavour welcomeOther extraBitesEnabled extraBites doubledBitesEnabled doubledBites cocktailWine cocktailWineProvided cocktailSoftProvided cocktailBarNotes cocktailSoftChoices cocktailJuiceFlavours cocktailSoftOther cocktailChampagne cocktailChampagneOther cocktailChampagneTower dinnerWine dinnerWineSupplier dinnerWater dinnerWaterSupplier childMenus childMenuCount childMenuDetails vegetarianMenuCount veganMenuCount halalMenuCount kosherMenuCount allergyGuestCount distinctSpecialMealCount cocktailAdultCount veganCheese veganCheeseCount cheeseWine dessertByCouple dessertFlavour macaronFlavours entremetsNotes trouNormandEnabled trouNormandChoice trouNormandCustom mignardisesEnabled iceCreamBar fruitBar dessertChampagne dessertChampagneOther dessertChampagneTower snackEnabled snackChoices nightLongDrinks nightDrink1 nightDrink2 nightDrink3 nightBar nightService nightAlcoholSupplier').split(' '));
type CalendarItem={id:string;title:string;dates:string[];place:string;status:string};
type ExperienceItem=CalendarItem&{fields:{label:string;value:string}[]};
export type LeaderHomeSnapshot={prestations:CalendarItem[];experiences:ExperienceItem[]};
const dates=(items:unknown[])=>[...new Set(items.filter((v):v is string=>typeof v==='string'&&validBookDate(v)))].sort();
function dossierTitle(d:Dossier){
 return d.displayTitle||d.title||d.planningSource?.title||d.names?.filter(Boolean).join(' et ')||d.occasion||'Prestation';
}
const stage=(d:Dossier)=>d.status==='confirmed'?'Ordonnancement OK':d.signedAt?'Signé':'En cours de signature';
const demoEvent=(e:PortalState['events'][number])=>!e.catalogSource&&[
 ['e1','Cocktail des Oliviers','2026-09-10','Villa des Oliviers'],
 ['e2','Mariage au domaine','2026-09-12','Domaine des Pins'],
 ['e3','Déjeuner de rentrée','2026-09-19','Maison du Rivage'],
].some(([id,name,date,place])=>e.id===id&&e.name===name&&e.date===date&&e.place===place);
export function leaderHomeSnapshot(s:PortalState):LeaderHomeSnapshot{
 const events=(s.events??[]).filter(e=>!demoEvent(e));
 const experiences:ExperienceItem[]=[];
 const linked=new Set<string>();
 for(const d of s.catering??[]){
  if(d.status==='archived')continue;
  const event=events.find(e=>e.id===(d.eventId||d.linkedEventId));
  if(event)linked.add(event.id);
  const values=d.values??{};
  const tasting=d.occasion==='Dégustation';
  const display=activeServiceValues(values,tasting,d.planningSource?.formula);
  const fields=culinary.filter(f=>culinaryIds.has(f.id)).flatMap(f=>{
   const value=f.id==='formula'?display.formula||d.planningSource?.formula||event?.formula:display[f.id];
   return typeof value==='string'&&value.trim()?[{label:f.id==='nightLongDrinks'?'Option bar de nuit (3 long drinks)':f.label,value}]:[];
  });
  const calendarDates=dates([values.date,...(event?.dates?.length?event.dates:event?[event.date]:d.planningSource?.dates??[]),values.welcomeDate,values.brunchDate]);
  experiences.push({id:d.id,title:dossierTitle(d),dates:calendarDates,place:values.place||event?.place||'',status:stage(d),fields});
 }
 const prestations:CalendarItem[]=[
  ...experiences.map(({fields,...item})=>item),
  ...events.filter(e=>!linked.has(e.id)).map(e=>({id:e.id,title:e.name,dates:dates(e.dates?.length?e.dates:[e.date]),place:e.place,status:'Prestation planifiée'}))
 ];
 const order=(a:CalendarItem,b:CalendarItem)=>(a.dates[0]||'9999').localeCompare(b.dates[0]||'9999')||a.title.localeCompare(b.title,'fr');
 return {prestations:prestations.sort(order),experiences:experiences.sort(order)};
}
