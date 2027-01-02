import {validBookDate as safeDate} from './book-date.ts';
import {serviceQuantities,serviceQuantitySummary} from './service-quantities.ts';
import {formatChildMenus,readChildMenus} from './child-menus.ts';
import {activeServiceValues,chopLines,orderedFountainText,fountainOrders,normandChoices,mignardiseChoices,snackBarAnswer,cocktailSelection,serviceChoiceOptions,serviceFieldVisible,nightBarSelected,withLegacyDrinkOptions} from './event-menu.ts';
import {brunchFormula,allowedMenuSelection,isMenuSelectionField,optionalMealSelection,alternativeMealOptions} from './menu-selections.ts';
import {alternativeMealSummary,chouxText, canonicalChouxFlavours, dietCountFields, dietCountOrder, dietTotal, isChouxDessert, readDietCounts, validateGuestFood, type GuestFood} from './book-details.ts';
import type {ShoppingList} from './shopping-list';
import {syncMignardiseProduction,type MignardiseLine} from './mignardise-production.ts';
import {pieceLabelKey, piecesWithoutFiche, soldPieces, withPieceIds} from './pieces-production.ts';
import {missingLogistics} from './logistics.ts';
import {transition,eventDates,addDays,LABO_BUFFER,canWithdrawErroneousPrep,dateInLaboWindow,isLaboBirthday,importedLaboBirthdays,laboConflictForPrestation,teamWithoutPlanningDemos,blankRoadbook,staffingTargets,type State,type Event,type PlanningStage,type StaffingNeeds} from './model';
import {animationSlotAllowed,roadTimelineChoiceOptions,roadTimelineRows,teamTimelineLabels,timelineDateText,timelineDetail,timelinePlace} from './book-timeline.ts';
import {allCocktailChoices,allFields,formulas,offers,parts,occasions,brochures,brochureForOccasion,dossierFields,starterInFormula,starterPlanned} from './portal-fields';
import {canonicalTableware,tablewareSummary,tablesSummary} from './book-reception.ts';
import {createContract,type Contract} from './contrat.ts';
export type Actor={siteAdmin?:boolean;leader?:boolean;key:string;label:string;admin:boolean;staff:boolean;caseId?:string;slot?:'a'|'b'};
type Key={digest:string;expires:string};
type Entry={id:string;at:string;by:string;text:string};
type Suggestion={id:string;at:string;by:string;field:string;value:string;status:'open'|'accepted'|'rejected'};
type Ratios={kitchen:number;service:number;hosts:number;drivers:number};
export type Dossier={mignardisePlan?:MignardiseLine[];guestFood?:GuestFood[];shoppingList?:ShoppingList;serviceNote?:string;planToReview?:boolean;ratios?:Ratios;approvedAt?:string;approvedBy?:string;reopened?:boolean;ownerId?:string;occasion?:string;title?:string;displayTitle?:string;brochure?:string;custom?:boolean;id:string;rev:number;names:[string,string];values:Record<string,string>;locks:string[];status:'draft'|'confirmed'|'archived';linkedEventId?:string;eventId?:string;goAt?:string;signedAt?:string;missionsOpenedAt?:string;staffingAlerts?:{date:string;role:string;needed:number;remaining:number}[];staffingNeeds?:StaffingNeeds;productionPlan?:{pieceId?:string;purchased?:boolean;recipe?:string;catalogVersion?:number;label:string;unit:string;quantity:number;plannedDate?:string}[];keys:Partial<Record<'a'|'b',Key>>;events:Entry[];proposals:Suggestion[];accord:Partial<Record<'a'|'b',string>>;contracts?:Contract[];planningSource?:{title:string;dates:string[];reference:string;formula?:string;guests?:number;guestLabel?:string;hours?:string}};
export type PortalState=State&{pieceRecipes?:Record<string,string>;catering?:Dossier[];portalOptions?:State['portalOptions']};

export class PortalError extends Error{constructor(message:string,public status=400){super(message)}}
function requirePortal(v:unknown,msg:string,status=400):asserts v{if(!v)throw new PortalError(msg,status)}
const now=()=>new Date().toISOString();
const safeText=(x:unknown,max:number)=>{requirePortal(typeof x==='string'&&x.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x),'Texte invalide.');return x.trim()};
const fieldMap=new Map(allFields.map(x=>[x.id,x]));
const breakdown=(v:Record<string,string>)=>Number(v.adults||0)+Number(v.children||0)+Number(v.providers||0);
const count=(v:Record<string,string>,d?:Dossier)=>breakdown(v)||d?.planningSource?.guests||0;
const isTasting=(d:Dossier)=>d.occasion==='Dégustation'||/^degustation(?:$|[ ·:\-])/.test(fold(d.planningSource?.title||d.title||''));
export function planningStage(d:Dossier):PlanningStage{ return d.status==='confirmed'?'ready':d.signedAt?'signed':'signature'; }
export function eventPlanningStage(s:PortalState,id:string):PlanningStage|undefined{
 const d=(s.catering??[]).find(d=>d.status!=='archived'&&(d.eventId===id||d.linkedEventId===id));return d?planningStage(d):undefined;
}
const todayParis=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function targets(d:Dossier,n:number|undefined){
 if(d.ratios){
  const r=d.ratios;
  return {chefs:r.kitchen?(n?Math.ceil(n/r.kitchen):1):0,serveurs:r.service?(n?Math.ceil(n/r.service):null):0,maitreHotel:r.hosts,chauffeurs:r.drivers};
 }
 if(d.values.formula==='Plateaux repas')return {chefs:0,serveurs:0,maitreHotel:0,chauffeurs:1};
 if(!d.brochure||d.brochure==='Traiteur')return staffingTargets(n);
 const kitchenOnly=['Atelier team building','Concours culinaire'].includes(d.values.formula);
 return {chefs:n?Math.ceil(n/40):1,serveurs:kitchenOnly?0:n?Math.ceil(n/25):null,maitreHotel:0};
}
// Mise en place is separate from staffing at the venue and from the kitchen GO.
function birthdayDossier(s:PortalState,d:Dossier){
 const event=s.events.find(e=>e.id===(d.eventId||d.linkedEventId));
 return isLaboBirthday({name:name(d),place:d.values.place??''})||!!event&&isLaboBirthday(event);
}
export function hasPaymentTracking(s:PortalState,d:Dossier){
 const nameHint=fold(d.planningSource?.title||d.title||d.occasion||'');
 return d.status!=='archived'&&!isTasting(d)&&!birthdayDossier(s,d)&&!/^atelier(?:$|[ ·:\-])/.test(nameHint);
}
function laboPrepCandidates(s:PortalState,d:Dossier,today:string){
 if(birthdayDossier(s,d)||(!isTasting(d)&&!d.signedAt)||d.status==='archived')return [];
 const event=s.events.find(e=>e.id===(d.eventId||d.linkedEventId));
 if(!event)return [];
 const first=eventDates(event).filter(safeDate).sort()[0];
 if(!first)return [];
 const covered=new Set(s.missions.filter(m=>m.event===event.id&&fold(m.role)==='mise en place').map(m=>m.date));
 const before=isTasting(d)?3:LABO_BUFFER.before;
 return Array.from({length:before},(_,i)=>addDays(first,i-before))
  .filter(date=>date>=today&&!covered.has(date))
  .map(date=>({date,eventId:event.id,blocked:s.workshops.some(w=>w.atLabo&&w.date===date)||importedLaboBirthdays(s,date).length>0}));
}
function syncLaboPrep(s:PortalState,d:Dossier,a:Actor,today:string){
 const missing=laboPrepCandidates(s,d,today).filter(x=>!x.blocked);
 for(const {date,eventId} of missing)s.missions.push({
  id:'traiteur-prep-'+crypto.randomUUID(),event:eventId,role:'Mise en place',date,start:'',end:'',capacity:4,people:[]
 });
 if(missing.length)add(d,a,'Mise en place au Labo · '+missing.length+' mission(s) ouverte(s) sans horaire');
 return missing.length;
}
function laboPrepSummary(s:PortalState){
 const today=todayParis();const planned=new Map<string,boolean>();
 for(const d of (s.catering??[]).filter(d=>!isTasting(d)))for(const x of laboPrepCandidates(s,d,today))planned.set(x.eventId+':'+x.date,x.blocked);
 return {missing:[...planned.values()].filter(x=>!x).length,blocked:[...planned.values()].filter(Boolean).length};
}
// Reprise ciblée : postes générés par Book et anciens postes importés à une
// place sans horaire. Ne pas modifier les horaires, inscriptions ou pointages.
function prepCapacityCandidates(s:PortalState,today:string){
 const active=new Set((s.catering??[]).filter(d=>d.status!=='archived'&&!birthdayDossier(s,d)&&(isTasting(d)||!!d.signedAt)).map(d=>d.eventId||d.linkedEventId));
 return s.missions.filter(m=>(m.id.startsWith('traiteur-prep-')||m.capacity===1&&!m.start&&!m.end)&&m.role==='Mise en place'&&m.date>=today&&m.capacity<4&&active.has(m.event)&&!canWithdrawErroneousPrep(s,m));
}
function logisticsCandidates(s:PortalState,d:Dossier,today:string){
 if(birthdayDossier(s,d)||(!isTasting(d)&&!d.signedAt)||d.status==='archived')return [];
 const event=s.events.find(e=>e.id===(d.eventId||d.linkedEventId));
 return event?missingLogistics(event,s.missions,today).filter(x=>!isTasting(d)||x.phase==='La veille').map(x=>({...x,eventId:event.id})):[];
}
function syncLogistics(s:PortalState,d:Dossier,a:Actor,today:string){
 const missing=logisticsCandidates(s,d,today);
 for(const {date,eventId} of missing)s.missions.push({
  id:'traiteur-log-'+crypto.randomUUID(),event:eventId,role:'Logistique',date,start:'',end:'',capacity:1,people:[]
 });
 if(missing.length)add(d,a,'Logistique · '+missing.length+' mission(s) ouverte(s) sans horaire');
 return missing.length;
}
function logisticsSummary(s:PortalState){
 const today=todayParis();
 return new Set((s.catering??[]).filter(d=>!isTasting(d)).flatMap(d=>logisticsCandidates(s,d,today).map(x=>x.eventId+':'+x.date))).size;
}
// Les dégustations planifiées n'ont pas besoin de signature ni de GO pour ouvrir
// leurs trois jours de mise en place et leur logistique de la veille.
function tastingSupportSummary(s:PortalState){
 const today=todayParis();const prep=new Map<string,boolean>();const logistics=new Set<string>();
 for(const d of (s.catering??[]).filter(isTasting)){
  for(const x of laboPrepCandidates(s,d,today))prep.set(x.eventId+':'+x.date,x.blocked);
  for(const x of logisticsCandidates(s,d,today))logistics.add(x.eventId+':'+x.date);
 }
 return {prepMissing:[...prep.values()].filter(x=>!x).length,prepBlocked:[...prep.values()].filter(Boolean).length,logisticsMissing:logistics.size};
}
function syncTastingSupport(s:PortalState,d:Dossier,a:Actor,today:string){
 if(!isTasting(d))return 0;
 return syncLaboPrep(s,d,a,today)+syncLogistics(s,d,a,today);
}

export function openStaffingMissions(s:PortalState,d:Dossier,a:Actor){
 if(isTasting(d)||birthdayDossier(s,d))return 0;
 const ev=s.events.find(e=>e.id===(d.eventId||d.linkedEventId));requirePortal(ev,'Prestation introuvable.',404);
 const t=d.staffingNeeds??targets(d,count(d.values,d)||ev.guests);
 const roles=[{key:'driver',role:'Service chauffeur',capacity:t.chauffeurs??0,matches:['service chauffeur']},{key:'chef',role:'Chef leader',capacity:t.chefs,matches:['chef leader','chef']},{key:'service',role:'Service',capacity:t.serveurs,matches:['service','serveur','serveuse']},{key:'mh',role:'Maître d’hôtel',capacity:t.maitreHotel,matches:['maitre d’hotel','maitre d\'hotel']}];
 const today=todayParis();
 const dates=[...new Set(eventDates(ev))].filter(date=>date>=today);let changed=0;
 const alerts:{date:string;role:string;needed:number;remaining:number}[]=[];
 for(const date of dates)for(const r of roles){
  if(r.capacity===null)continue;
  const planned=s.missions.filter(m=>m.event===ev.id&&m.date===date&&r.matches.includes(fold(m.role)));
  const adjustable=planned.filter(m=>m.autoStaffing&&!m.start&&!m.end&&!s.clocks.some(c=>c.mission===m.id));
  const minHeld=(m:typeof adjustable[number])=>m.people.length;
  let capacity=planned.reduce((n,m)=>n+m.capacity,0);
  if(capacity>r.capacity){
   for(const m of [...adjustable].reverse()){
    const n=Math.max(0,Math.min(capacity-r.capacity,m.capacity-minHeld(m)));if(!n)continue;
    const next=m.capacity-n;capacity-=n;changed++;
    if(next===0)s.missions=s.missions.filter(x=>x.id!==m.id);else m.capacity=next;
   }
   if(capacity>r.capacity)alerts.push({date,role:r.role,needed:r.capacity,remaining:capacity});
  }else if(capacity<r.capacity){
   const remaining=r.capacity-capacity, auto=adjustable[0];
   if(auto)auto.capacity+=remaining;
   else s.missions.push({id:'traiteur-mission-'+d.id+'-'+date+'-'+r.key+'-'+crypto.randomUUID(),event:ev.id,role:r.role,date,start:'',end:'',capacity:remaining,people:[],autoStaffing:true});
   changed++;
  }
 }
 if(JSON.stringify(d.staffingAlerts??[])!==JSON.stringify(alerts)){d.staffingAlerts=alerts;changed++;}
 if(!d.missionsOpenedAt||changed){d.missionsOpenedAt=now();add(d,a,alerts.length?'Missions ajustées ; postes préservés à arbitrer':'Missions ouvertes ou ajustées sans horaire aux dates de prestation');}
 return changed+syncLaboPrep(s,d,a,today)+syncLogistics(s,d,a,today);
}
function signDossier(s:PortalState,d:Dossier,a:Actor){
 requirePortal(!isTasting(d),'Une dégustation offerte ne nécessite pas de signature.',409);
 requirePortal(!birthdayDossier(s,d),'Créer les anniversaires au Labo dans Ateliers, sur leur créneau réel.',409);
 requirePortal(d.status==='draft'&&!d.signedAt,'Ce dossier n’est plus en cours de signature.',409);
 let ev=s.events.find(e=>e.id===(d.linkedEventId||d.eventId));
 if(!ev){
  const {date,place}=d.values;
  requirePortal(safeDate(date)&&place,'Renseigner la date et le lieu avant de préparer l’équipe.');
  requirePortal(!s.events.some(e=>eventDates(e).includes(date)&&fold(e.place)===fold(place)),'Ce lieu est déjà au planning à cette date. Rattacher le dossier au bon événement.',409);
  requirePortal(!laboConflictForPrestation(s,date),'Conflit Labo avec un atelier sur la période J−4 à J+2.',409);
  ev={id:crypto.randomUUID(),date,place,name:name(d),guests:count(d.values,d),budget:0,lat:null,lng:null,formula:d.values.customTitle|| (d.values.formula==='À définir'?undefined:d.values.formula)};
  s.events.push(ev);s.roadbooks.push(blankRoadbook(ev.id));
 }
 d.signedAt=now();d.linkedEventId=ev.id;d.eventId=ev.id;d.staffingNeeds=targets(d,count(d.values,d)||ev.guests);
 add(d,a,'Signature enregistrée ; équipe à constituer, sans production');
 openStaffingMissions(s,d,a);
}
const names=(d:Dossier)=>d.names.filter(Boolean).join(' et ');
const name=(d:Dossier)=>d.title||d.planningSource?.title||'Mariage de '+names(d);
const pending=(d:Dossier)=>d.proposals.some(p=>p.status==='open');
function fieldValue(key:string,val:unknown,d?:Dossier){
 const f=fieldMap.get(key);requirePortal(f,'Champ inconnu.');
 let v=safeText(val,f.kind==='checklist'?4000:f.kind==='long'?1400:230);
 if(f.kind==='date'&&(v||f.required))requirePortal(safeDate(v),'La date est invalide.');
 if(f.kind==='time'&&v)requirePortal(/^([01]\d|2[0-3]):[0-5]\d$/.test(v),'Horaire invalide.');
 if(f.kind==='choice')requirePortal(!v||(roadTimelineChoiceOptions[key]??serviceChoiceOptions[key])?.includes(v),'Ce choix n’est pas proposé.');
 if(f.kind==='checkbox')requirePortal(!v||v==='Oui','Valeur de case à cocher invalide.');
 if(f.kind==='number'&&v)requirePortal(/^\d{1,4}$/.test(v)&&Number(v)<=2000,'Effectif invalide.');
 if(d){
  const fields=dossierFields(!d.occasion||d.occasion==='Mariage',!!d.custom);
  requirePortal([...fields.road,...fields.culinary].some(x=>x.id===key),'Champ indisponible pour cette prestation.');
  if(key==='formula')requirePortal(!isTasting(d),'La dégustation n’a pas de formule.');
  if(key==='customTitle'||key==='customDetails')requirePortal(v,'Préciser la prestation personnalisée.');
 }
 if(key==='extraFountainOrders'&&v){const normalized=fountainOrders(v);requirePortal(v===JSON.stringify(normalized)&&Object.keys(normalized).length<=16,'Quantités de fontaines invalides.');}
 if(key==='trouNormandChoice'&&v)requirePortal(normandChoices.some(item=>item===v),'Choix de trou normand invalide.');
 if(key==='mignardiseAssortment'&&v)requirePortal(chopLines(v).every(item=>mignardiseChoices.some(choice=>choice===item)),'Choix de mignardises invalide.');
 if(key==='veganCheeseCount'&&v)requirePortal(Number(v)>0,'Renseigner au moins une portion de fauxmage.');
 if(key==='tablewareChoices'){try{v=canonicalTableware(v)}catch(e){throw new PortalError((e as Error).message)}}
 if(key==='childMenus'){try{
  const rows=readChildMenus(v);v=formatChildMenus(rows);
  if(new Set(rows.map(row=>row.meal)).size>1&&v!==d?.values.childMenus)throw Error('Choisir un seul menu enfant pour les deux tranches d’âge.');
 }catch(e){throw new PortalError((e as Error).message)}}
 if(key==='chouxFlavours'){try{v=canonicalChouxFlavours(v,d?.values.chouxFlavours)}catch(e){throw new PortalError((e as Error).message)}}
 if(f.kind==='menu')requirePortal(offers(d?.brochure).includes(v),'Formule inconnue.');
 if(f.required)requirePortal(v,'Ce champ est obligatoire.');
 return v;
}
const add=(d:Dossier,a:Actor,text:string,at=now())=>{d.events.unshift({id:crypto.randomUUID(),at,by:a.label,text});d.events=d.events.slice(0,250)};
function update(d:Dossier,key:string,val:string,a:Actor){if(d.values[key]===val)return;requirePortal(!d.linkedEventId||!['date','place'].includes(key)||(key==='place'&&a.admin&&d.planningSource&&!d.values.place),'Pour une prestation liée, le lieu et la date restent ceux du planning.',409);const before=d.values[key];d.values[key]=val;add(d,a,fieldMap.get(key)!.label+' · '+(before||'∅')+' → '+(val||'∅'))}
export function accessOptions(s:PortalState){
 return (s.catering??[]).filter(d=>d.status==='draft'&&!d.signedAt).flatMap(d=>{
  const e=d.linkedEventId?s.events.find(x=>x.id===d.linkedEventId):undefined;
  return (e?eventDates(e):[d.values.date]).map(date=>({id:d.id,date,name:e?.name||name(d),eventId:e?.id,...(isTasting(d)?{tasting:true}:{})}));
 });
}
export function publicTeamState(s:PortalState){const {catering,pieceRecipes:________,portalOptions:__,seedArchive:___,portalStages:____,portalNeeds:_____,portalTastings:______,portalServiceNotes:_______,...state}=s as PortalState&{seedArchive?:unknown};const portalStages=Object.fromEntries((catering??[]).filter(d=>d.status!=='archived'&&(d.eventId||d.linkedEventId)).map(d=>[d.eventId||d.linkedEventId,planningStage(d)]));const portalNeeds=Object.fromEntries((catering??[]).filter(d=>d.status!=='archived'&&!isTasting(d)&&planningStage(d)!=='signature'&&(d.eventId||d.linkedEventId)).map(d=>[d.eventId||d.linkedEventId,d.staffingNeeds??targets(d,count(d.values,d)||s.events.find(e=>e.id===(d.eventId||d.linkedEventId))?.guests)]));const portalTastings=Object.fromEntries((catering??[]).filter(d=>d.status!=='archived'&&isTasting(d)&&(d.eventId||d.linkedEventId)).map(d=>[d.eventId||d.linkedEventId,true as const]));const portalServiceNotes=Object.fromEntries((catering??[]).flatMap(d=>{const event=d.eventId||d.linkedEventId;return d.status!=='archived'&&event&&d.serviceNote?[[event,d.serviceNote] as const]:[]}));return {...teamWithoutPlanningDemos(state),portalStages,portalNeeds,portalTastings,portalServiceNotes,portalOptions:accessOptions(s)}}
type LeaderRef={id:string;label:string};
export const managesDossier=(a:Actor,d:Dossier)=>!!(a.siteAdmin||(a.staff&&a.leader&&d.ownerId===a.key));
// Snapshot of already-issued access when the wedding-day rule was requested.
// Do not reactivate links that had already expired under the old policy.
const weddingLinkCutover='2026-12-16T16:37:40.000Z';
const parisOffset=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',timeZoneName:'longOffset'});
function weddingLink(d:Dossier){
 return d.occasion==='Mariage'||(!d.occasion&&!d.title&&d.names.every(Boolean)&&!/^(?:brunch|degustation|anniversaire|atelier)(?:$|[ ·:\-])/.test(fold(d.planningSource?.title||'')));
}
function weddingExpiry(date:string){
 if(!safeDate(date))return;
 const midnight=Date.parse(date+'T00:00:00.000Z')+86_400_000;
 let candidate=midnight;
 for(let i=0;i<2;i++){
  const timezone=parisOffset.formatToParts(new Date(candidate)).find(p=>p.type==='timeZoneName')?.value;
  const offset=timezone?.match(/^GMT([+-])(\d{2}):(\d{2})$/);
  if(!offset)return;
  candidate=midnight-(offset[1]==='-'?-1:1)*(Number(offset[2])*60+Number(offset[3]))*60_000;
 }
 return new Date(candidate).toISOString();
}
function clientLinkExpiry(d:Dossier,k:Key|undefined){
 if(!k)return;
 return weddingLink(d)&&k.expires>weddingLinkCutover?weddingExpiry(d.values.date):k.expires;
}
const teamPrivateFields=new Set(['planner','access','external','notes','diet','mignardiseAssortment','mignardiseComment']);
function actorMenuValues(values:Record<string,string>,a:Actor){
 values=withLegacyDrinkOptions(values);
 const {mignardiseAssortment,mignardiseComment,...withoutLegacy}=values;
 if(a.staff)return withoutLegacy;
 const {distinctSpecialMealCount:_,...visible}=withoutLegacy;
 if(visible.dessertByCouple!=='Oui')delete visible.dessertByCouple;
 return visible;
}
function validateServiceSelection(key:string,value:string,values:Record<string,string>,old:Record<string,string>,actor:Actor,tasting=false,fallbackFormula?:string){
 if(key==='mignardiseAssortment'||key==='mignardiseComment')requirePortal(value===old[key],'Les détails des mignardises sont réservés à la production cuisine.',403);
 const selectedFormula=values.formula&&values.formula!=='À définir'?values.formula:fallbackFormula;
 if(value&&value!==old[key])requirePortal(animationSlotAllowed(key,old,selectedFormula),'Cette animation dépasse le nombre prévu par la formule.');
 if(key==='distinctSpecialMealCount')requirePortal(actor.staff&&actor.admin,'Seul le responsable peut valider le nombre de repas de remplacement.',403);
 if(key==='dessertByCouple')requirePortal(actor.staff&&actor.admin,'Seul le responsable de ce dossier peut préciser qui fournit le dessert.',403);
 if(value&&value!==old[key])requirePortal(serviceFieldVisible(key,values,tasting,fallbackFormula),'Activez d’abord cette option du déroulé.');
 if(key==='optionalMain'||key==='optionalSides'){
  const selection=optionalMealSelection(key,selectedFormula||'',values[key==='optionalMain'?'main':'sides']);
  const allowed=selection.mode==='catalog'?selection.groups.flatMap(g=>g.items):[];
  requirePortal(chopLines(value).every(item=>allowed.includes(item)||chopLines(old[key]).includes(item)),'Ce choix supplémentaire ne figure pas sur la carte disponible.');
 }
 if(key==='extraBites'||key==='doubledBites'){
  const allowed=key==='extraBites'?allCocktailChoices().flatMap(g=>g.items):cocktailSelection(values);
  const oldLines=chopLines(old[key]);
  requirePortal(chopLines(value).every(item=>allowed.includes(item)||oldLines.includes(item)),'Cette pièce ne fait pas partie des choix disponibles.');
 }
}
export function view(s:PortalState,a:Actor,leaders:LeaderRef[]=[]){
 const ds=(s.catering??[]).filter(d=>d.status!=='archived'&&(a.staff||a.caseId===d.id));
 return {pieceRecipes:a.staff?s.pieceRecipes??{}:undefined,leader:!!a.leader,canReassign:!!a.siteAdmin,leaders:a.siteAdmin?leaders:undefined,laboPrep:a.siteAdmin?laboPrepSummary(s):undefined,prepCapacityMissing:a.siteAdmin?prepCapacityCandidates(s,todayParis()).length:undefined,logisticsMissing:a.siteAdmin?logisticsSummary(s):undefined,tastingSupport:a.siteAdmin?tastingSupportSummary(s):undefined,teamEvents:a.siteAdmin?s.events.filter(e=>e.date>=now().slice(0,10)&&!(s.catering??[]).some(d=>d.status!=='archived'&&(d.linkedEventId===e.id||d.eventId===e.id))).map(({id,name,date,place})=>({id,name,date,place})):undefined,mode:a.admin?'admin':a.staff?'team':'client',actor:a.label,slot:a.slot,dossiers:ds.map(d=>{
   const admin=managesDossier(a,d),teamReadOnly=a.staff&&!admin;
   const {mignardisePlan,guestFood,shoppingList:internalShoppingList,serviceNote,displayTitle,ratios,ownerId,keys,events,proposals,contracts,planningSource,productionPlan,staffingNeeds,missionsOpenedAt,staffingAlerts,approvedBy,...rest}=d;
   return {...rest,...(admin?{guestFood}:{}),...(a.staff?{serviceNote}:{}),displayTitle:a.staff?displayTitle:undefined,goAt:a.staff?d.goAt:undefined,tasting:isTasting(d),starterIncluded:!isTasting(d)&&starterPlanned(d.values,planningSource?.formula),starterInFormula:!isTasting(d)&&starterInFormula(d.values,planningSource?.formula),laboBirthday:birthdayDossier(s,d),values:teamReadOnly?Object.fromEntries(Object.entries(withLegacyDrinkOptions(d.values)).filter(([k])=>!teamPrivateFields.has(k))):actorMenuValues(d.values,a),approvedBy:teamReadOnly?undefined:approvedBy,ownerId:a.siteAdmin?ownerId:undefined,leaderLabel:a.staff&&ownerId?(leaders.find(x=>x.id===ownerId)?.label??'Leader désigné'):undefined,canGo:admin,ratios:admin?ratios:undefined,editable:admin,stage:planningStage(d),missionsOpenedAt:admin?missionsOpenedAt:undefined,staffingAlerts:admin?staffingAlerts:undefined,staffingNeeds:a.staff?staffingNeeds:undefined,productionPlan:admin?productionPlan:undefined,guestSource:planningSource?{total:planningSource.guests,label:a.staff?planningSource.guestLabel:undefined}:undefined,planningSource:a.staff?planningSource:undefined,contracts:a.siteAdmin?contracts?.map(({id,serial,createdAt})=>({id,serial,createdAt})):undefined,events:admin?events:[],proposals:admin?proposals:proposals.filter(p=>a.slot&&p.by===a.key&&!['mignardiseAssortment','mignardiseComment'].includes(p.field)),access:admin?{a:clientLinkExpiry(d,keys.a),b:clientLinkExpiry(d,keys.b)}:undefined};
 })};
}
export function actorFromDigest(s:PortalState,digest:string,at=now()):Actor|undefined{
 for(const d of s.catering??[]){if(d.status==='archived')continue;for(const slot of ['a','b'] as const){
  const k=d.keys?.[slot];if(k&&k.digest===digest&&(clientLinkExpiry(d,k)??'')>at)return {key:d.id+':'+slot,label:d.names[slot==='a'?0:1],admin:false,staff:false,caseId:d.id,slot};
 }}
}
export async function digestKey(key:string){
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
 return Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
}
export function randomKey(){
 return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
const teamTimelineAliases:Record<string,string>={'Photo':'Photos','Welcome':'Accueil','Entrée en salle':'Dîner','Ouverture de bal':'Bal'};
const teamTimelineLabel=(s:string)=>fold(teamTimelineAliases[s]||s);
function notifyKitchen(s:PortalState,d:Dossier,text:string){
 if(!d.eventId)return;
 (s.kitchenAlerts??=[]).unshift({id:crypto.randomUUID(),event:d.eventId,at:now(),text});
}
export function applyPortal(input:PortalState, action:any, actor:Actor, issued?:Key, nextLeader?:LeaderRef){
 let s=structuredClone(input);
 if(action.type==='link-piece-recipe'){
  requirePortal(actor.siteAdmin,'Correspondances réservées à l’administration Traiteur.',403);
  const piece=pieceLabelKey(safeText(action.label,1400)),recipe=safeText(action.recipe,80);
  requirePortal(piece&&recipe,'Choisir une pièce et sa fiche.');
  requirePortal(Object.keys(s.pieceRecipes??{}).length<500||Object.hasOwn(s.pieceRecipes??{},piece),'Limite de correspondances atteinte.');
  (s.pieceRecipes??={})[piece]=recipe;
  return {state:s,id:undefined};
 }
 const ds=s.catering??(s.catering=[]);
 if(action.type==='expand-prep-capacity'){
  requirePortal(actor.siteAdmin,'Accès administrateur requis.',403);
  for(const mission of prepCapacityCandidates(s,todayParis()))mission.capacity=4;
  return {state:s,id:undefined};
 }
 if(action.type==='open-tasting-missions'){
  requirePortal(actor.siteAdmin,'Accès administrateur requis.',403);
  const today=todayParis();
  for(const d of ds)if(syncTastingSupport(s,d,actor,today))d.rev++;
  return {state:s,id:undefined};
 }
 if(action.type==='open-logistics'){
  requirePortal(actor.siteAdmin,'Accès administrateur requis.',403);
  const today=todayParis();
  for(const d of ds)if(!isTasting(d)&&syncLogistics(s,d,actor,today))d.rev++;
  return {state:s,id:undefined};
 }
 if(action.type==='open-labo-prep'){
  requirePortal(actor.siteAdmin,'Accès administrateur requis.',403);
  const today=todayParis();
  for(const d of ds)if(!isTasting(d)&&syncLaboPrep(s,d,actor,today))d.rev++;
  return {state:s,id:undefined};
 }
 if(action.type==='open-import-staffing'){
  requirePortal(actor.siteAdmin,'Accès administrateur requis.',403);
  const items=ds.filter(d=>d.status!=='archived'&&d.planningSource);
  requirePortal(items.length===53&&new Set(items.map(d=>d.planningSource!.reference)).size===53&&items.every(d=>(d.signedAt||isTasting(d)||birthdayDossier(s,d))&&s.events.some(e=>e.id===(d.eventId||d.linkedEventId)&&e.catalogSource===d.planningSource!.reference)),'Les 53 dossiers signés n’ont pas été retrouvés à l’identique. Aucun changement.',409);
  for(const d of items){const old=d.missionsOpenedAt;if(openStaffingMissions(s,d,actor)||!old)d.rev++;}
  return {state:s,id:undefined};
 }
 if(action.type==='record-import-signatures'){
  requirePortal(actor.siteAdmin,'Accès administrateur requis.',403);
  const items=ds.filter(d=>d.status!=='archived'&&d.planningSource);
  requirePortal(items.length===53&&new Set(items.map(d=>d.planningSource!.reference)).size===53&&items.every(d=>s.events.some(e=>e.id===d.linkedEventId&&e.catalogSource===d.planningSource!.reference)),'Les 53 dossiers repris n’ont pas été retrouvés à l’identique. Aucun changement.',409);
  for(const d of items){if(d.status==='draft'&&!d.signedAt&&!isTasting(d)&&!birthdayDossier(s,d)){signDossier(s,d,actor);d.rev++;}}
  return {state:s,id:undefined};
 }
 if(action.type==='adopt-planning'){
  requirePortal(actor.siteAdmin,'Accès administrateur requis.',403);
  const items=planCateringAdoption(s);
  requirePortal(ds.filter(x=>x.status!=='archived').length+items.filter(x=>!x.dossier).length<=200,'Limite de dossiers actifs atteinte.');
  for(const {event:e,dossier,names:pair} of items){
   const reused=Boolean(dossier);
   const d:Dossier=dossier??{id:crypto.randomUUID(),rev:1,names:pair,values:{date:e.date,place:e.place,formula:'À définir'},locks:['date','place','formula'],status:'draft',keys:{},events:[],proposals:[],accord:{}};
   d.linkedEventId=e.id;
   d.planningSource={title:e.name,dates:[...eventDates(e)],reference:e.catalogSource!,formula:e.formula,guests:e.guests||undefined,guestLabel:e.guestLabel,hours:e.serviceHours};
   if((!d.values.formula||d.values.formula==='À définir')&&e.formula){const exact=formulas.find(v=>fold(v)===fold(e.formula!));if(exact)d.values.formula=exact;}
   if(reused)d.rev++;else ds.push(d);
   add(d,actor,'Créé ou repris dans Traiteur à partir du calendrier ; ordonnancement à valider');
  }
  return {state:s,id:undefined};
 }
 if(action.type==='create'){
  requirePortal(actor.siteAdmin||(actor.staff&&actor.leader),'Accès administrateur requis.',403);
  requirePortal(ds.filter(x=>x.status!=='archived').length<200,'Limite de dossiers actifs atteinte.');
  const kind=action.kind??'Mariage',wedding=kind==='Mariage';
  requirePortal(occasions.includes(kind),'Type d’événement inconnu.');
  const occasion=kind==='Autre événement'?safeText(action.occasion??'',80):kind;
  const brochure=brochureForOccasion(kind,action.brochure);
  requirePortal(occasion&&brochure&&brochures.includes(brochure)&&(kind!=='Autre événement'||!occasions.includes(occasion)),'Préciser l’événement et sa plaquette.');
  const title=wedding?undefined:safeText(action.title??'',120);
  const a=safeText(action.a??'',80),b=safeText(action.b??'',80);
  requirePortal(wedding?a&&b:title&&a,wedding?'Renseigner les deux prénoms.':'Indiquer un titre et un contact.');
  const mode=kind==='Dégustation'?'standard':action.mode??'standard',custom=mode!=='standard';
  requirePortal(['standard','copy','blank'].includes(mode),'Mode inconnu.');
  const formula=kind==='Dégustation'?'':mode==='blank'?'Sur mesure':action.formula??'À définir';
  requirePortal(kind==='Dégustation'||offers(brochure).includes(formula)&&(mode!=='copy'||!['À définir','Sur mesure'].includes(formula)),'Formule inconnue.');
  const extra:Record<string,string>={};
  if(custom){
   extra.customTitle=fieldValue('customTitle',action.customTitle??'');
   extra.customDetails=fieldValue('customDetails',action.customDetails??'');
   requirePortal(extra.customTitle&&extra.customDetails,'Nommer et décrire la prestation personnalisée.');
  }
  requirePortal(!action.eventId||actor.siteAdmin,'Rattachement réservé au responsable.',403);
  const linked=action.eventId? s.events.find(e=>e.id===action.eventId):undefined;
  requirePortal(!action.eventId||linked,'Prestation introuvable.',404);
  requirePortal(!linked||!ds.some(x=>x.status!=='archived'&&(x.linkedEventId===linked.id||x.eventId===linked.id)),'Un dossier est déjà associé à cette prestation.',409);
  const date=fieldValue('date',linked?.date??action.date),place=fieldValue('place',linked?.place??action.place);
  requirePortal(!isLaboBirthday({name:linked?.name||title||occasion,place}),'Créer les anniversaires au Labo dans Ateliers, sur leur créneau réel.',409);
  requirePortal(!ds.some(x=>x.status!=='archived'&&x.values.date===date&&(title?x.title===title:x.names[0]===a&&x.names[1]===b)),'Ce dossier existe déjà.',409);
  const d:Dossier={id:crypto.randomUUID(),rev:1,ownerId:actor.leader?actor.key:undefined,occasion,title,brochure,custom,names:[a,b],locks:['date','place','formula',...Object.keys(extra)],values:{date,place,formula,...extra},status:'draft',linkedEventId:linked?.id,keys:{},events:[],proposals:[],accord:{}};
  add(d,actor,linked?'Dossier lié à une prestation existante':'Dossier créé ; option au planning');ds.push(d);return {state:s,id:d.id};
 }
 const d=ds.find(x=>x.id===action.id);
 requirePortal(d&&d.status!=='archived','Dossier introuvable.',404);
 const manager=managesDossier(actor,d);
 requirePortal(manager||actor.caseId===d.id,actor.staff?'Ce dossier est en lecture seule.':'Dossier introuvable.',actor.staff?403:404);
 actor={...actor,admin:manager};
 requirePortal(action.rev===d.rev,'Le dossier a changé. Recharge les données avant d’enregistrer.',409);
 if(action.type==='save-guest-food'){
  requirePortal(actor.staff&&manager,'Fiche convives réservée au responsable du dossier.',403);
  let rows:GuestFood[];
  let overrides:Record<string,string>={};
  try{
   rows=validateGuestFood(action.rows);
   for(const row of rows)if(row.kind==='diet'&&row.meal&&['Végétarien','Végan'].includes(row.diet)){
    const old=(d.guestFood??[]).some(prior=>prior.kind==='diet'&&prior.diet===row.diet&&prior.slot===row.slot&&prior.meal===row.meal);
    if(!old&&!alternativeMealOptions(row.diet).includes(row.meal))throw new Error('Choisir un plat de la carte correspondant au régime.');
   }
   if(action.dietCounts!==undefined){
    const counts=readDietCounts(action.dietCounts);
    for(const diet of dietCountOrder){
     const named=rows.filter(row=>row.kind==='diet'&&row.diet===diet);
     const slots=new Set(named.map(row=>row.kind==='diet'?row.slot:undefined));
     if(named.length>Number(counts[diet])||slots.size!==named.length||[...slots].some(slot=>slot===undefined||slot>Number(counts[diet])))throw new Error('Une ligne nominative doit correspondre à un convive dans l’effectif du régime.');
     overrides[dietCountFields[diet]]=counts[diet];
    }
    overrides.distinctSpecialMealCount=String(dietTotal(counts));
   }
  }catch(e){throw new PortalError((e as Error).message)}
  if(JSON.stringify(rows)!==JSON.stringify(d.guestFood??[])||Object.entries(overrides).some(([k,v])=>d.values[k]!==v)){
   if(rows.length)d.guestFood=rows;else delete d.guestFood;
   Object.assign(d.values,overrides);
   add(d,actor,'Fiche interne des spécificités alimentaires et allergies mise à jour');d.rev++;
  }
  return {state:s,id:d.id};
 }
 if(action.type==='save-service-note'){
  requirePortal(actor.staff&&manager,'Note de service réservée au responsable du dossier.',403);
  const note=safeText(action.note,2000);
  if(note!==(d.serviceNote??'')){
   if(note)d.serviceNote=note;else delete d.serviceNote;
   add(d,actor,'Note de service interne mise à jour');d.rev++;
  }
  return {state:s,id:d.id};
 }
 if(action.type==='rename'){
  requirePortal(manager&&d.status==='draft'&&!birthdayDossier(s,d),'Renommage réservé au responsable du dossier en cours.',403);
  const title=safeText(action.title,120);
  requirePortal(title&&!/[\r\n\t]/.test(title),'Indiquer un nom de dossier sur une seule ligne.');
  const previous=d.displayTitle||d.title||d.planningSource?.title||d.names.filter(Boolean).join(' & ');
  if(title!==previous){
   d.displayTitle=title;
   add(d,actor,'Dossier renommé · '+previous+' → '+title);
   d.rev++;
  }
  return {state:s,id:d.id};
 }
 if(action.type==='assign-leader'){
  requirePortal(actor.siteAdmin,'Réattribution réservée à l’administration Traiteur.',403);
  requirePortal(nextLeader?.id===action.leaderId&&nextLeader?.label,'Choisir un Leader expérience actif.');
  if(nextLeader.id!==d.ownerId){d.ownerId=nextLeader.id;add(d,actor,'Leader expérience attribué · '+nextLeader.label);d.rev++;}
  return {state:s,id:d.id};
 }
 if(action.type==='plan-tasting'){
  requirePortal(manager&&isTasting(d)&&d.status==='draft','Planification de la dégustation indisponible.',403);
  const {date,place}=d.values;
  requirePortal(safeDate(date)&&place,'Renseigner la date et le lieu de la dégustation.');
  let ev=s.events.find(e=>e.id===(d.linkedEventId||d.eventId));
  if(!ev){
   requirePortal(!s.events.some(e=>eventDates(e).includes(date)&&fold(e.place)===fold(place)),'Un événement existe déjà à ce lieu et à cette date.',409);
   requirePortal(!laboConflictForPrestation(s,date),'Conflit Labo avec un atelier sur la période J−4 à J+2.',409);
   ev={id:crypto.randomUUID(),date,place,name:name(d),guests:count(d.values,d),budget:0,lat:null,lng:null,formula:'Dégustation offerte'};
   s.events.push(ev);s.roadbooks.push(blankRoadbook(ev.id));
  }
  d.eventId=ev.id;d.linkedEventId=ev.id;d.status='confirmed';
  add(d,actor,'Dégustation offerte planifiée sans signature ni accord client.');syncTastingSupport(s,d,actor,todayParis());d.rev++;
  return {state:s,id:d.id};
 }
 if(birthdayDossier(s,d))requirePortal(!['contract','approve','accord','record-signature','go','save-production-plan','ratios','reopen'].includes(action.type),'Cet anniversaire au Labo se gère dans Ateliers, sur son créneau réel.',409);
 if(isTasting(d))requirePortal(!['contract','approve','accord','record-signature','go','save-production-plan','ratios','reopen'].includes(action.type),'Ce dossier est une dégustation offerte : parcours commercial non applicable.',409);
 if(action.type==='issue'||action.type==='revoke'){
  requirePortal(actor.admin,'Accès administrateur requis.',403);
  requirePortal(action.slot==='a'||action.slot==='b','Accès invalide.');
  const slot=action.slot as 'a'|'b';
  if(action.type==='issue'){
   requirePortal(d.names[slot==='a'?0:1],'Renseigner le prénom du destinataire avant de créer le lien.');
   requirePortal(issued,'Impossible de préparer le lien.');
   if(weddingLink(d)){
    const expires=weddingExpiry(d.values.date);
    requirePortal(expires&&expires>now(),'Indiquer une date de mariage valide et non passée avant de créer le lien.');
    d.keys[slot]={...issued,expires};
   }else d.keys[slot]=issued;
  }
  else delete d.keys[slot];
  add(d,actor,(action.type==='issue'?'Lien créé ou renouvelé : ':'Lien révoqué : ')+d.names[slot==='a'?0:1]);
 }else if(action.type==='contract'){
  requirePortal(actor.siteAdmin,'Accès administrateur requis.',403);
  requirePortal(d.status==='draft'||d.status==='confirmed','Dossier inaccessible.',409);
  const old=d.contracts??(d.contracts=[]);
  requirePortal(old.length<12,'Trop de versions de contrat pour ce dossier.');
  try{const c=createContract(d.values,action.details,actor.label,old.length+1);old.push(c);add(d,actor,'PDF contractuel préparé · version '+c.serial);}
  catch(e){throw new PortalError(e instanceof Error?e.message:'Contrat incomplet.',400);}
 }else if(action.type==='approve'){
  requirePortal(actor.slot&&d.status==='draft'&&d.signedAt&&!pending(d),'Validation client indisponible.',403);
  requirePortal(count(d.values,d)>0&&d.values.welcome&&(d.title||d.values.dinner),'Compléter les effectifs et le déroulé avant validation.');
  requirePortal(d.values.customTitle||d.values.formula&&d.values.formula!=='À définir'||d.values.main||d.values.bites||d.planningSource?.formula,'Préciser la formule ou le menu avant validation.');
  d.approvedAt=now();d.approvedBy=actor.label;add(d,actor,'Choix culinaires et roadbook validés par le client');
 }else if(action.type==='ratios'){
  requirePortal(actor.admin,'Accès administrateur requis.',403);
  const r=action.ratios;
  if(r!==null){
   requirePortal(r&&[r.kitchen,r.service,r.hosts,r.drivers].every(x=>Number.isInteger(x)&&x>=0&&x<=2000)&&(r.kitchen||r.service||r.hosts||r.drivers),'Vérifier les ratios de personnel.');
   d.ratios={kitchen:r.kitchen,service:r.service,hosts:r.hosts,drivers:r.drivers};
  }else delete d.ratios;
  add(d,actor,'Ratios de personnel · '+(r?[r.kitchen,r.service,r.hosts,r.drivers].join(' / '):'retour à la plaquette'));
 }else if(action.type==='reopen'){
  requirePortal(actor.admin&&(actor.leader||actor.siteAdmin)&&d.status==='confirmed','Réouverture non autorisée.',403);
  requirePortal(d.eventId,'Prestation introuvable.');
  d.status='draft';d.reopened=true;d.accord={};delete d.approvedAt;delete d.approvedBy;
  notifyKitchen(s,d,'Dossier rouvert · suspendre la préparation en attendant le nouveau GO.');
  add(d,actor,'Réouverture après GO · cuisine prévenue');
 }else if(action.type==='accord'){
  requirePortal(actor.slot&&d.status==='confirmed','Accord indisponible.',403);
  if(!d.accord[actor.slot]){d.accord[actor.slot]=now();add(d,actor,'Accord de lecture, sans signature contractuelle');}
 }else{
  requirePortal(d.status==='draft','La version validée est figée.',409);
  if(action.type==='record-signature'){
   requirePortal(actor.admin&&action.confirmed===true,'Confirmer que le contrat est déjà signé.',403);
   signDossier(s,d,actor);
  }else if(action.type==='save-production-plan'){
   requirePortal(actor.admin&&d.signedAt,'La prestation doit être signée avant de préparer la production.',403);
   requirePortal(Array.isArray(action.lines)&&action.lines.length<=80,'Plan de production invalide.');
   delete d.planToReview;
   const oldPlan=d.productionPlan;
   const sold=soldPieces(d.values,isTasting(d),d.planningSource?.formula);
   d.productionPlan=action.lines.map((l:unknown)=>{
    requirePortal(l&&typeof l==='object','Ligne de production invalide.');
    const row=l as Record<string,unknown>,label=safeText(row.label,160),unit=safeText(row.unit,32),plannedDate=safeText(row.plannedDate??'',10),quantity=row.quantity;
    requirePortal(label&&unit&&typeof quantity==='number'&&Number.isFinite(quantity)&&quantity>0&&quantity<100000&&(!plannedDate||safeDate(plannedDate)),'Renseigner produit, unité et quantité ; vérifier la date de production.');
    const recipe=safeText(row.recipe??'',80);
    requirePortal(recipe&&Number.isInteger(row.catalogVersion),'Choisir une fiche technique pour chaque ligne.');
    const targetEvent=s.events.find(e=>e.id===(d.eventId||d.linkedEventId));
    requirePortal(!plannedDate||(targetEvent?eventDates(targetEvent):[d.values.date]).some(date=>dateInLaboWindow(plannedDate,date)),'Date hors réservation du laboratoire.');
    const pieceId=safeText(row.pieceId??'',1500);
    requirePortal(!pieceId||sold.some(piece=>piece.id===pieceId),'Cette pièce ne figure plus parmi les choix du dossier.',409);
    requirePortal(row.purchased===undefined||typeof row.purchased==='boolean','Mode de préparation invalide.');
    return {pieceId:pieceId||undefined,...(row.purchased?{purchased:true}:{}),recipe,catalogVersion:Number(row.catalogVersion),label,unit,quantity,plannedDate:plannedDate||undefined};
   });
   d.productionPlan=withPieceIds(sold,d.productionPlan!);
   const changes=d.productionPlan!.map((p,i)=>JSON.stringify(p)!==JSON.stringify(oldPlan?.[i])?p.label+' · '+p.quantity+' '+p.unit+(p.purchased?' · achat':''):'').filter(Boolean);
   for(const p of oldPlan??[])if(!d.productionPlan!.some(x=>x.label===p.label))changes.push('Retrait · '+p.label);
   if(changes.length&&d.reopened)notifyKitchen(s,d,'Plan en révision · '+changes.join(' / '));
   add(d,actor,'Plan de production préparé · '+changes.join(' / '));
  }else if(action.type==='set-planning-names'){
   requirePortal(actor.admin&&d.planningSource,'Action réservée au responsable Traiteur.',403);
   requirePortal(!d.keys.a&&!d.keys.b,'Révoquer les liens avant de modifier les destinataires.',409);
   const a=safeText(action.a,80),b=safeText(action.b,80);requirePortal(a&&b,'Renseigner les deux prénoms.');
   d.names=[a,b];add(d,actor,'Prénoms du dossier renseignés');
  }else if(action.type==='edit'){
   requirePortal(action.fields&&typeof action.fields==='object'&&!Array.isArray(action.fields),'Modifications invalides.');
   const list=Object.entries(action.fields);requirePortal(list.length<=allFields.length,'Modifications invalides.');
   const validated=list.map(([k,v])=>{requirePortal(actor.admin||!d.locks.includes(k),'Ce champ est verrouillé.',403);return [k,fieldValue(k,v,d)] as const;});
   // The former general Oui generated a billing line; preserve that review
   // indicator on existing dossiers, never implicitly mark the new option Oui.
   if(validated.some(([k,v])=>k==='nightInterview'&&v==='Oui')&&!validated.some(([k])=>k==='nightLongDrinks')&&!d.values.nightLongDrinks&&!nightBarSelected(d.values)){
    validated.push(['nightLongDrinks','Non']);
   }
   const future={...d.values,...Object.fromEntries(validated)};
   const replacesLegacy=validated.some(([k])=>k==='drinkOptions')&&d.values.cocktailSoftProvided==='Oui';
   if(replacesLegacy)future.cocktailSoftProvided='';
   const editsDrinks=validated.some(([k])=>k==='drinkOptions');
   if(editsDrinks&&!validated.some(([k])=>k==='nightBar'))future.nightBar='';
   if(editsDrinks&&!actor.admin&&d.locks.includes('nightBar'))requirePortal(nightBarSelected(future)===nightBarSelected(d.values),'Le bar de nuit est verrouillé.',403);
   const formula=future.formula??'';
   for(const [k,v] of validated)validateServiceSelection(k,v,future,d.values,actor,isTasting(d),d.planningSource?.formula);
   for(const [k,v] of validated)if(k==='bites'&&isTasting(d)){
    const allowed=[...allCocktailChoices().flatMap(g=>g.items),...chopLines(d.values.bites)];
    requirePortal(chopLines(v).every(item=>allowed.includes(item)),'Cette pièce n’est pas dans la carte de dégustation.');
   }
   for(const [k,v] of validated)if(isMenuSelectionField(k)&&k!=='optionalMain'&&k!=='optionalSides')requirePortal(allowedMenuSelection(k,k==='brunch'?brunchFormula(formula,future.brunchType):formula,v,d.values[k]||'',d.custom,isTasting(d)),'Ce choix ne figure pas sur la carte de la formule.');
   for(const [k,v] of validated)update(d,k,v,actor);
   if(replacesLegacy)update(d,'cocktailSoftProvided','',actor);
   if(editsDrinks&&d.values.nightBar==='Oui'&&!validated.some(([k])=>k==='nightBar'))update(d,'nightBar','',actor);
   if(action.fields.chouxFlavours)requirePortal(isChouxDessert(d.values.dessert||''),'Choisir une pièce montée de choux avant de renseigner les arômes.');
   if(action.fields.starterTime||action.fields.starterTimeEnd||action.fields.starterPlace)requirePortal(!isTasting(d)&&starterPlanned(d.values,d.planningSource?.formula),'Prévoir une entrée dans le menu avant de renseigner son heure.');
  }else if(action.type==='lock'){
   requirePortal(actor.admin,'Accès administrateur requis.',403);requirePortal(fieldMap.has(action.field),'Champ inconnu.');requirePortal(!d.linkedEventId||!['date','place'].includes(action.field),'Champ fixé par le planning.',409);
   if(d.locks.includes(action.field)){d.locks=d.locks.filter(k=>k!==action.field);add(d,actor,'Champ déverrouillé : '+fieldMap.get(action.field)!.label)}
   else {d.locks.push(action.field);add(d,actor,'Champ verrouillé : '+fieldMap.get(action.field)!.label)}
  }else if(action.type==='propose'){
   requirePortal(!actor.staff&&actor.caseId===d.id&&d.locks.includes(action.field)&&(!d.linkedEventId||!['date','place'].includes(action.field)),'Proposition indisponible.',403);
   requirePortal(d.proposals.filter(p=>p.status==='open').length<50&&d.proposals.length<200,'Trop de propositions sur ce dossier.');
   const val=fieldValue(action.field,action.value,d);
   validateServiceSelection(action.field,val,d.values,d.values,actor,isTasting(d),d.planningSource?.formula);
   requirePortal(val!==d.values[action.field],'La valeur est déjà renseignée.');
   d.proposals.push({id:crypto.randomUUID(),at:now(),by:actor.key,field:action.field,value:val,status:'open'});
   add(d,actor,'Proposition : '+fieldMap.get(action.field)!.label);
  }else if(action.type==='resolve'){
   requirePortal(actor.admin,'Accès administrateur requis.',403);
   const p=d.proposals.find(p=>p.id===action.proposal&&p.status==='open');requirePortal(p,'Proposition introuvable.');
   requirePortal(typeof action.accept==='boolean','Décision invalide.');
   if(action.accept){
    if(p.value&&p.field==='chouxFlavours')requirePortal(isChouxDessert(d.values.dessert||''),'Choisir une pièce montée de choux avant de renseigner les arômes.');
    if(p.value&&['starterTime','starterTimeEnd','starterPlace'].includes(p.field))requirePortal(!isTasting(d)&&starterPlanned(d.values,d.planningSource?.formula),'Prévoir une entrée dans le menu avant de renseigner son heure.');
    validateServiceSelection(p.field,p.value,d.values,d.values,actor,isTasting(d),d.planningSource?.formula);
    if(isMenuSelectionField(p.field)&&p.field!=='optionalMain'&&p.field!=='optionalSides')requirePortal(allowedMenuSelection(p.field,p.field==='brunch'?brunchFormula(d.values.formula||'',d.values.brunchType):d.values.formula||'',p.value,d.values[p.field]||'',d.custom,isTasting(d)),'Ce choix ne figure pas sur la carte de la formule.');
    update(d,p.field,fieldValue(p.field,p.value,d),actor);
    if(p.field==='drinkOptions'&&d.values.cocktailSoftProvided==='Oui')update(d,'cocktailSoftProvided','',actor);
    if(p.field==='drinkOptions'&&d.values.nightBar==='Oui')update(d,'nightBar','',actor);
   }
   p.status=action.accept?'accepted':'rejected';add(d,actor,'Proposition '+(action.accept?'acceptée':'refusée')+' : '+fieldMap.get(p.field)!.label);
  }else if(action.type==='archive'){
   requirePortal(actor.admin,'Accès administrateur requis.',403);requirePortal(!d.signedAt,'Un dossier signé ne peut pas être archivé comme un brouillon.',409);d.keys={};d.status='archived';add(d,actor,'Dossier archivé, option retirée');
  }else if(action.type==='go'){
   requirePortal(actor.admin,'Accès administrateur requis.',403);requirePortal(!pending(d),'Arbitrer les propositions avant de valider.');
   requirePortal(d.signedAt,'Enregistrer la signature avant de valider l’ordonnancement.',409);
   requirePortal(d.productionPlan?.length||action.noProduction===true,'Préparer les lignes de production ou confirmer qu’il n’y a pas de production au Labo.',409);
   requirePortal(actor.leader||actor.siteAdmin,'Validation réservée au Leader expérience ou à l’administration Traiteur.',403);
   requirePortal(!d.planToReview,'Recontrôler et enregistrer le plan de production après modification.',409);
   requirePortal(d.approvedAt,'Validation du client requise sur la version actuelle.',409);
   const uncovered=piecesWithoutFiche(soldPieces(d.values,isTasting(d),d.planningSource?.formula),d.productionPlan??[]);
   requirePortal(!uncovered.length,'Fiche technique manquante pour '+uncovered.map(piece=>piece.label).slice(0,6).join(', ')+'.',409);
   requirePortal(d.productionPlan?.every(p=>p.recipe&&p.catalogVersion)??true,'Relier les lignes aux fiches avant le GO.');
   const v=d.values;requirePortal(count(v,d)>0&&v.welcome&&(d.title||v.dinner),d.title?'Indiquer les effectifs et le début de prestation.':'Indiquer les effectifs et les horaires d’accueil et de dîner avant le GO.');
   // Reuse the live conflict guard, including the staff Labo buffer, without an extra write.
   const linked=d.linkedEventId?s.events.find(e=>e.id===d.linkedEventId):undefined;
   requirePortal(!d.linkedEventId||linked,'La prestation liée n’existe plus.',409);
   requirePortal(v.place,'Indiquer le lieu de réception avant le GO.');
   if(linked){requirePortal(linked.date===v.date&&(linked.place.trim()===v.place||(d.planningSource&&!linked.place.trim())),'La date ou le lieu de la prestation a changé dans le planning. Le dossier reste en brouillon.',409);if(!linked.place.trim())linked.place=v.place;linked.guests=count(v,d);}
   else{
    requirePortal(!s.events.some(e=>e.date===v.date&&e.place.trim().toLowerCase()===v.place.trim().toLowerCase()),'Une prestation existe déjà au même lieu et à la même date. Le dossier reste en option.',409);
    s=transition(s,{type:'event',name:name(d),date:v.date,place:v.place,guests:count(v,d),staffing:[]}) as PortalState;
   }
   const event=linked||s.events.at(-1)!;
   if(d.occasion&&(v.customTitle||v.formula!=='À définir'))event.formula=v.customTitle||v.formula;
   const stored=s.catering!.find(x=>x.id===d.id)!;
   const rb=s.roadbooks.find(b=>b.event===event.id)!;
   if(stored.reopened){
    for(const k of ['welcomer','cocktail','diner','gateau','brunch','aSavoir'])rb.food[k]='';
    for(const k of ['vaisselle','nappages','deco','prestataire','photographer','photoLocation','mairiePlace','ceremonyPlace','planB','camion','autres'])rb.comments[k]='';
    rb.planner='';
    const times=[...Object.values(teamTimelineLabels),'Début de prestation'];
    for(const t of rb.timeline)if(times.some(label=>teamTimelineLabel(label)===teamTimelineLabel(t.label))){t.time='';t.note=t.note.split('\n').filter(line=>!line.startsWith('Lieu du roadbook : ')&&!line.startsWith('Fin du temps fort : ')&&!line.startsWith('Date du roadbook : ')&&!line.startsWith('Précision du roadbook : ')).join('\n');}
   }
   rb.clients=names(d);if(v.planner)rb.planner=v.planner;
   const assignFilled=(record:Record<string,string>,data:Record<string,string>)=>{for(const [k,value] of Object.entries(data))if(value)record[k]=value;};
   assignFilled(rb.comments,{vaisselle:tablewareSummary(v),nappages:tablesSummary(v),deco:v.decor||'',prestataire:v.external||'',photographer:v.photographer||'',photoLocation:v.photoLocation||'',mairiePlace:v.mairiePlace||'',ceremonyPlace:[v.secularOnSite==='Oui'?'Cérémonie laïque sur le lieu de réception':'',v.ceremonyPlace].filter(Boolean).join(' · '),planB:v.planB||'',
    camion:v.access||'',autres:[v.notes, (breakdown(v)?[['Adultes',v.adults],['Enfants',v.children],['Prestataires',v.providers]].filter(([,n])=>n).map(([label,n])=>label+' : '+n).join(' · '):d.planningSource?.guests?'Convives (tableau des prestations) : '+d.planningSource.guests:'')].filter(Boolean).join('\n')});
   const counts=parts.filter(p=>v[p.id]).map(p=>p.label+' '+v[p.id]).join(' · ');
   if(counts)rb.comments.autres=[rb.comments.autres,counts].filter(Boolean).join('\n');
   const service=activeServiceValues(v,isTasting(d),d.planningSource?.formula);
   const quantities=serviceQuantitySummary(serviceQuantities(v,d.planningSource?.guests),v);
   const quantityNote=(value:string)=>value?'Repère plaquette : '+value:'';
   const join=(...keys:string[])=>keys.map(k=>service[k]).filter(Boolean).join(' · ');
   const summary=(...keys:string[])=>keys.filter(k=>service[k]).map(k=>fieldMap.get(k)?.label+' : '+service[k]).join(' · ');
   assignFilled(rb.food,{welcomer:[join('welcomeFountains','welcomeTeaFlavour','welcomeOther',...(v.welcomeFountains?[]:['soft'])),summary('welcomeLemonadeStyle'),quantityNote(quantities.welcome),snackBarAnswer(v)==='Oui'?'Bar à goûter'+(service.snackBarNotes?' : '+service.snackBarNotes:' prévu'):''].filter(Boolean).join(' · '),
    cocktail:[orderedFountainText(v),join('bites','extraBites','wine',...(v.welcomeFountains||v.cocktailSoftProvided?['soft']:[]),'station'),summary('cocktailLemonadeStyle','champenoiseFlavour','doubledBites','cocktailWine','wineColours','cocktailWineProvided','cocktailWineNotes','cocktailSoftChoices','cocktailJuiceFlavours','cocktailSoftOther','drinkOptions','cocktailBarNotes','cocktailAlcoholNotes','beerBarNotes','beerTapNotes','cocktailChampagne','cocktailChampagneOther'),service.cocktailChampagneTower==='Oui'?'Champagne Tower au cocktail':'',quantityNote(quantities.cocktail)].filter(Boolean).join(' · '),
    diner:[summary('globalDiet','optionalMain','optionalSides'),alternativeMealSummary(d.guestFood,v),join('customTitle','customDetails','formula','optionalAmuse','starter','optionalStarter','main','sides','cheese'),(service.veganCheese==='Oui'?'Fauxmage végan : '+(service.veganCheeseCount?service.veganCheeseCount+' portion(s)':'quantité à préciser'):'').trim(),summary('childMenus','childMenuCount','childMenuDetails','vegetarianMenuCount','veganMenuCount','halalMenuCount','kosherMenuCount','allergyGuestCount','dinnerWine','dinnerWineColours','dinnerWineSupplier','dinnerWineNotes','dinnerWater','dinnerWaterSupplier','cheeseWine'),quantityNote(quantities.meal)].filter(Boolean).join(' · '),
    gateau:[v.dessert,summary('trouNormandEnabled','trouNormandChoice','trouNormandCustom','mignardisesEnabled','iceCreamBar','fruitBar'),chouxText(v)&&'Arômes des choux : '+chouxText(v).replaceAll('\n',', '),summary('dessertByCouple','dessertFlavour','macaronFlavours','entremetsNotes','dessertChampagne','dessertChampagneOther'),service.dessertChampagneTower==='Oui'?'Champagne Tower au dessert':''].filter(Boolean).join(' · '),
    brunch:join('brunchType','brunch'),aSavoir:[join('diet','portions'),summary('nightBar','nightService','nightAlcoholSupplier','nightLongDrinks','nightDrink1','nightDrink2','nightDrink3','nightBarNotes','nightProvidedByCouple','snackChoices')].filter(Boolean).join(' · ')});
   const wedding=!d.occasion?!d.title:d.occasion==='Mariage';
   const formula=v.formula&&v.formula!=='À définir'?v.formula:d.planningSource?.formula;
   const clientTimeline=roadTimelineRows(v,{wedding,starter:starterPlanned(v,d.planningSource?.formula),formula})
    .filter(row=>row.fields.includes(row.id))
    .map(({id:k})=>{
     const place=timelinePlace(v,k),detail=timelineDetail(v,k);
     const dates=k==='welcome'?[timelineDateText(v.welcomeDate),timelineDateText(v.welcomeEndDate)]:k==='brunchTime'?[timelineDateText(v.brunchDate)]:[];
     const end=v[k+'End'];
     return {label:k==='welcome'&&!wedding?'Début de prestation':teamTimelineLabels[k],time:v[k]||'',note:[
      place&&(linked?'Lieu du roadbook : ':'')+place,
      end&&'Fin du temps fort : '+end+(v[k]&&end<v[k]&&!(k==='welcome'&&v.welcomeEndDate)?' (J+1)':''),
      dates.some(Boolean)&&'Date du roadbook : '+dates.filter(Boolean).join(' → '),
      detail&&'Précision du roadbook : '+detail,
     ].filter(Boolean).join('\n')};
    }).filter(row=>row.time||row.note);
   if(linked){
    for(const entry of clientTimeline){
     const old=rb.timeline.find(t=>teamTimelineLabel(t.label)===teamTimelineLabel(entry.label));
     if(old){
      if(entry.time)old.time=entry.time;
      if(entry.note){
       const updated=entry.note.split('\n');
       const managed=['Lieu du roadbook : ','Fin du temps fort : ','Date du roadbook : ','Précision du roadbook : '].filter(prefix=>updated.some(line=>line.startsWith(prefix)));
       old.note=[...old.note.split('\n').filter(line=>line&&!managed.some(prefix=>line.startsWith(prefix))),...updated].join('\n');
      }
     }
     else rb.timeline.push(entry);
    }
   }else rb.timeline=clientTimeline;
   const prefix='traiteur-prod-'+stored.id+'-';
   const existing=s.production.filter(p=>p.event===event.id&&p.id.startsWith(prefix));
   if(stored.reopened){
    const completed=existing.filter(p=>p.done).map(p=>p.label+' · '+p.quantity+' '+p.unit+' par '+p.doneBy);
    if(completed.length)add(stored,actor,'Déjà préparé avant révision · '+completed.join(' / '));
    s.production=s.production.filter(p=>!existing.includes(p));
    notifyKitchen(s,stored,'Nouveau GO · contrôler les quantités et les préparations déjà réalisées.');
    delete stored.reopened;
   }
   for(const [i,p] of (stored.productionPlan??[]).filter(line=>!line.purchased).entries()){
    const id='traiteur-prod-'+stored.id+'-'+i;
    const old=existing.find(x=>x.id===id);
    const same=old&&old.recipe===p.recipe&&old.catalogVersion===p.catalogVersion&&old.quantity===p.quantity&&old.unit===p.unit&&old.label===p.label&&old.plannedDate===p.plannedDate;
    if(!s.production.some(x=>x.id===id))s.production.push({...p,id,event:event.id,recipe:p.recipe!,done:same?old.done:false,doneBy:same?old.doneBy:null});
   }
   stored.staffingNeeds=targets(d,count(v,d)||event.guests);stored.status='confirmed';stored.eventId=event.id;stored.goAt=now();syncMignardiseProduction(s,stored);stored.rev++;add(stored,actor,'Ordonnancement validé ; plan de production transmis au Labo');
   return {state:s,id:d.id};
  }else throw new PortalError('Action inconnue.');
 }
 // Les modifications directes et les propositions acceptées passent par la même comparaison.
 const previous=input.catering?.find(item=>item.id===d.id);
 const changed=previous?allFields.filter(f=>previous.values[f.id]!==d.values[f.id]):[];
 if(changed.length&&d.productionPlan)d.planToReview=true;
 if(changed.length||action.type==='set-planning-names'){
  delete d.approvedAt;delete d.approvedBy;
  if(d.reopened)notifyKitchen(s,d,'En révision · '+changed.map(f=>f.label+' : '+(previous?.values[f.id]||'∅')+' → '+(d.values[f.id]||'∅')).join(' · '));
 }
 if(!isTasting(d)&&d.signedAt&&(action.type==='ratios'||changed.some(f=>['adults','children','providers','formula'].includes(f.id)))){
  d.staffingNeeds=targets(d,count(d.values,d)||s.events.find(e=>e.id===(d.eventId||d.linkedEventId))?.guests);
  openStaffingMissions(s,d,actor);
 }
 d.rev++;return {state:s,id:d.id};
}

const fold=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
function planningPair(e:Event):[string,string]{
 const m=e.name.match(/^Mariage\s*(?:[·:\-]\s*|de\s+)([^·:]{1,80}?)\s*(?:\s+et\s+|\s*&\s*)([^·:]{1,80})$/iu);
 return m?[m[1].trim(),m[2].trim()]:['',''];
}
/** The intended one-time calendar batch. No client action, GO or mail. */
export function planCateringAdoption(s:PortalState){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date());
 const rows=s.events.filter(e=>e.catalogSource&&(e.dates?.at(-1)||e.date)>=today);
 requirePortal(rows.length===53&&new Set(rows.map(e=>e.catalogSource)).size===53,'La reprise attend les 53 références uniques du calendrier. Aucune modification faite.',409);
 const ds=(s.catering??[]).filter(d=>d.status!=='archived');
 const used=new Set<string>();
 const out=rows.map(event=>{
  const names=planningPair(event);
  const exact=ds.filter(d=>d.linkedEventId===event.id||d.eventId===event.id||d.planningSource?.reference===event.catalogSource);
  requirePortal(exact.length<=1,'Des dossiers en double existent déjà. Aucun changement.',409);
  const already=exact.find(d=>d.planningSource?.reference===event.catalogSource);
  if(already)return {event,dossier:already,names,already:true};
  const match=exact.length?exact:ds.filter(d=>!d.linkedEventId&&!d.eventId&&names.every(Boolean)&&d.values.date===event.date&&([0,1].every(i=>fold(d.names[i])===fold(names[i]))||[0,1].every(i=>fold(d.names[i])===fold(names[1-i]))));
  requirePortal(match.length<=1,'Plusieurs dossiers correspondent à une prestation : aucun changement.',409);
  const d=match[0];
  if(d){requirePortal(!d.values.place||!event.place||fold(d.values.place)===fold(event.place),'Le lieu d’un dossier existant diffère du calendrier. Aucun changement.',409);requirePortal(d.status==='draft'&&!used.has(d.id),'Un dossier a déjà été validé ou correspond à plusieurs prestations. Aucun changement.',409);used.add(d.id);}
  return {event,dossier:d,names,already:false};
 });
 const pending=out.filter(x=>!x.already);
 requirePortal(pending.length===53||pending.length===0,'Reprise partielle détectée. Aucune modification faite.',409);
 return pending;
}
