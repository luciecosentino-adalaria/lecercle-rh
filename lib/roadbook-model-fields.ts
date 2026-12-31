import {orderedFountainText} from './event-menu.ts';
import {activeServiceValues,snackBarAnswer} from './event-menu.ts';
import {alternativeMealSummary,type GuestFood,bookHours,chouxText} from './book-details.ts';
import {parts,starterPlanned} from './portal-fields';
import {tablewareSummary,tablesSummary} from './book-reception.ts';
import {roadBrunchAnswer,timelineDateText,timelineDetail,timelineHours,timelinePlace} from './book-timeline.ts';
import {backupFormula} from './backup-template-key';
export type ModelSnapshot={
 guestFood?:GuestFood[];
 id:string;rev:number;names:[string,string];values:Record<string,string>;title?:string;serviceNote?:string;starterIncluded?:boolean;
 tasting?:boolean;status:string;guestSource?:{total?:number;label?:string};planningSource?:{formula?:string}
};
export const formatModelDate=(x:string|undefined)=>x?.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1')||'';
export const partyName=(d:ModelSnapshot)=>d.names.filter(Boolean).join(' et ')||d.title||'Prestation';
export function guestTotal(d:ModelSnapshot){
 const v=d.values,n=[v.adults,v.children,v.providers];
 return n.every(x=>typeof x==='string'&&/^\d{1,4}$/.test(x))?String(n.reduce((a,b)=>a+Number(b),0)):d.guestSource?.total!=null?String(d.guestSource.total):'';
}
export function roadbookModelFields(d:ModelSnapshot,at:Date):Record<string,string|boolean>{
 const v=activeServiceValues(d.values,!!d.tasting,d.planningSource?.formula);
 const joined=(items:([string,string|undefined]|string|undefined)[])=>items.flatMap(i=>typeof i==='string'?i.trim()?[i.trim()]:[]:i?.[1]?.trim()?[i[0]+' : '+i[1].trim()]:[]).join('\n');
 const starter=!d.tasting&&(d.starterIncluded||starterPlanned(v,d.planningSource?.formula));
 const scheduleNote=(label:string,id:string)=>[label,[timelineHours(v,id),timelinePlace(v,id),timelineDetail(v,id)].filter(Boolean).join(' · ')] as [string,string];
 const tail=[
  ...(v.tastingDate?[['Date de dégustation',timelineDateText(v.tastingDate)] as [string,string]]:[]),
  ...(v.snackBarScheduled!=='Non'?[scheduleNote('Bar à goûter','snackBarTime')]:[]),
  ...(v.cocktailTwoSteps!=='Non'?[scheduleNote('Cocktail · boissons seules','cocktailDrinks')]:[]),
  scheduleNote('Animation culinaire 2','stationTime2'),scheduleNote('Animation culinaire 3','stationTime3'),
  scheduleNote('Mise en bouche','amuseTime'),scheduleNote('Trou normand','trouNormandTime'),
  ...[['Entrée','starterTime'],['Plat','mainTime'],['Fromage','cheeseTime'],['Gâteau','cakeTime'],['Ouverture de bal','dance'],['Bar de nuit','night']].map(([label,id])=>[label+' · lieu',timelinePlace(v,id)] as [string,string]),
  ...(roadBrunchAnswer(v)==='Oui'?[['Brunch · lieu',timelinePlace(v,'brunchTime')] as [string,string]]:[]),
  scheduleNote('Fin de prestation','serviceFinishTime'),
 ];
 return {
  m_prenoms:partyName(d),m_date:formatModelDate(v.date),m_lieu:joined([v.place,['Accès et livraison',v.access]]),
  m_adultes:v.adults||'',m_enfants:v.children||'',m_prestataires:v.providers||'',m_total:guestTotal(d),
  m_prestations:joined([backupFormula(d),v.customTitle,v.customDetails,...parts.map(p=>[p.label,v[p.id]] as [string,string|undefined])]),
  m_wp:v.planner||'',m_vai:tablewareSummary(v),m_prest:v.external||'',m_deco:joined([tablesSummary(v),v.decor]),m_planb:v.planB||'',
  f_general:joined([['Formule',backupFormula(d)],['Animation',v.station]]),f_welcomer:joined([v.welcomeFountains||v.soft,['Variante de la citronnade',v.welcomeLemonadeStyle],['Parfum du thé',v.welcomeTeaFlavour],v.welcomeOther,...(!d.tasting&&snackBarAnswer(v)==='Oui'?[['Bar à goûter',v.snackBarNotes||'Prévu'] as [string,string]]:[])]),f_cocktail:joined([v.bites,['Pièces supplémentaires',v.extraBites],['Pièces doublées',v.doubledBites],['Cocktail de vin',v.wine],['Vins',v.wineColours],['Précisions sur le vin',v.cocktailWineNotes],['Sans alcool',v.welcomeFountains?v.soft:undefined],['Variante de la citronnade',v.cocktailLemonadeStyle],['Parfum de la soupe champenoise',v.champenoiseFlavour],['Softs fournis par Le Cercle',v.cocktailSoftChoices],['Parfums des jus',v.cocktailJuiceFlavours],['Autres softs',v.cocktailSoftOther],['Bar à cocktails',v.cocktailBarNotes],['Précisions sur les alcools',v.cocktailAlcoholNotes],['Bar à bières',v.beerBarNotes],['Tireuse à bière',v.beerTapNotes],['Bulles',v.cocktailChampagne],v.cocktailChampagneOther,v.cocktailChampagneTower==='Oui'?'Champagne Tower au cocktail':undefined]),
  f_diner:joined([['Exigence alimentaire globale',v.globalDiet],['Plats supplémentaires · sur devis',v.optionalMain],['Accompagnements supplémentaires · sur devis',v.optionalSides],['Repas de remplacement',alternativeMealSummary(d.guestFood,v)],['Mise en bouche',v.optionalAmuse],['Entrée',v.starter],['Entrée en option',v.optionalStarter],['Plat',v.main],['Accompagnements',v.sides],['Menus enfants',v.childMenus||v.childMenuCount],['Choix du menu enfant',v.childMenuDetails],['Menus végétariens',v.vegetarianMenuCount],['Menus végans',v.veganMenuCount],['Menus halal',v.halalMenuCount],['Menus casher',v.kosherMenuCount],['Convives avec allergie',v.allergyGuestCount],['Vin au repas',v.dinnerWine],['Couleurs de vin',v.dinnerWineColours],['Fournisseur du vin',v.dinnerWineSupplier],['Précisions sur le vin',v.dinnerWineNotes],['Eau au repas',v.dinnerWater],['Fournisseur de l’eau',v.dinnerWaterSupplier],['Fromage',v.cheese],...(v.veganCheese==='Oui'?[['Fauxmage végan',v.veganCheeseCount||'quantité à préciser'] as [string,string]]:[]),['Vin avec le fromage',v.cheeseWine]]),
  f_gateau:joined([v.dessertByCouple==='Oui'?'Dessert fourni par les mariés':undefined,v.dessert,['Parfum',v.dessertFlavour],['Arômes des macarons',v.macaronFlavours],['Commentaire pour l’entremets',v.entremetsNotes],['Bulles',v.dessertChampagne],v.dessertChampagneOther,v.dessertChampagneTower==='Oui'?'Champagne Tower au dessert':undefined,['Arômes des choux',chouxText(v).replaceAll('\n',', ')]]),f_brunch:joined([v.brunchType,v.brunch]),f_savoir:v.diet||'',f_confirmer:joined([v.portions,['Bar de nuit',v.nightBar],['Service',v.nightService],['Fournisseur de l’alcool',v.nightAlcoholSupplier],['Option bar de nuit · 14 € / personne',v.nightLongDrinks],['Long drink 1',v.nightDrink1],['Long drink 2',v.nightDrink2],['Long drink 3',v.nightDrink3],['Précisions du bar de nuit',v.nightBarNotes],['Mis à disposition par les mariés',v.nightProvidedByCouple],['Snacking de nuit',v.snackChoices],['Fontaines en option',orderedFountainText(v)],['Boissons en option',v.drinkOptions],['Couleurs de vin',v.wineColours]]),
  t_00_h:bookHours(v,'mairie'),t_00_n:v.mairiePlace||'',t_02_h:timelineHours(v,'welcome'),t_02_n:v.welcomePlace||'',t_03_h:bookHours(v,'ceremony'),t_03_n:v.ceremonyPlace||'',
  t_04_h:bookHours(v,'photo'),t_04_n:joined([v.photosOnSite==='Oui'?'Sur le lieu de réception':'',v.photoLocation]),t_05_h:bookHours(v,'cocktail'),t_05_n:v.cocktailPlace||'',t_06_h:bookHours(v,'stationTime'),t_06_n:joined([v.stationName||v.station,v.stationPlace]),
  t_09_h:bookHours(v,'dinner'),t_09_n:joined([v.dinnerPlace,timelineDetail(v,'dinner')]),t_10_h:starter?bookHours(v,'starterTime'):'',t_11_h:bookHours(v,'mainTime'),t_12_h:bookHours(v,'cheeseTime'),t_13_h:bookHours(v,'cakeTime'),
  t_14_h:bookHours(v,'dance'),t_15_h:bookHours(v,'night'),t_16_h:roadBrunchAnswer(v)==='Oui'?timelineHours(v,'brunchTime'):'',t_notes:joined([v.notes,...tail]),t_photographe:v.photographer||'',
  t_ceremonie_laique_sur_site:v.secularOnSite==='Oui',
  v_doc:new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(at),v_rdv:'',
 };
}
