'use client';
import {fountainKey,fountainOrders,mojitoFountain,normandChoices} from '@/lib/event-menu';
import {champenoiseFountain,cocktailSelection,dietDetailIds,dietInterviewAnswer,nightInterviewAnswer,hasLemonade,inferredChampenoiseFlavour,isChampenoiseFountain,serviceChoiceOptions,serviceDependencies,serviceFieldVisible,serviceSections} from '../../lib/event-menu';
import {brunchFormula,isBrunchFormula,isMenuSelectionField,menuSelectionFor,optionalMealSelection,selectionLines} from '../../lib/menu-selections';
import {bookHours,chouxFlavours,chouxText,dessertOptionLabel,hasCakeInspiration,isBookStage,isChouxDessert,isEntremetsDessert,isMacaronDessert,maxChouxFlavours,type GuestFood} from '../../lib/book-details';
import {buildReceptionMenu,receptionMenuAvailable,receptionMenuFilename} from '../../lib/reception-menu';
import ChildMenus from './child-menus';
import BookCreateDate from './book-create-date';
import GuestFoodEditor from './guest-food';
import { DossierPayments } from './dossier-payments';
import {AppointmentsOverview,DossierAppointmentsEditor} from './dossier-appointments';
import PaymentsOverview from './payments-overview';
import { DossierReceptionVenue } from './reception-venues';
import {Fragment,useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {catalogueCocktailLabels, piecesWithoutFiche, soldPieces, suggestedFiche, withPieceIds} from '../../lib/pieces-production';
import {allCocktailChoices,allFields,parts,offers,occasions,brochures,brochureForOccasion,receptionBirthdayKind,templateText,dossierFields,cocktailFor,suggestions,starterInFormula,starterPlanned,type Field} from '../../lib/portal-fields';
import {staffingTargets} from '../../lib/model';
import {contractFields} from '../../lib/contrat';
import {backupFileName,confirmedBackup,mayBackup,renderRoadbookBackup} from '../../lib/roadbook-backup';
import {backupFormula,backupTemplateKey,type BackupKind} from '../../lib/backup-template-key';
import {cocktailRoadAnswer,roadBrunchAnswer,roadTimelineChoiceOptions,roadTimelineRows,snackRoadAnswer,timelineDetail,timelineFieldIds} from '../../lib/book-timeline';
import {clientExtraGuests} from '../../lib/client-roadbook-recap';
import {upcomingDossierCounts} from '../../lib/traiteur-dashboard-counts';
import DossierAlerts from './dossier-alerts';
import {dossierAlerts} from '../../lib/dossier-alerts';
import {dossierHeadingDetails} from '../../lib/dossier-heading';
import {selectedBillingOptions} from '../../lib/culinary-billing';
import {extraAnimationPrice,optionPrice} from '../../lib/culinary-option-prices';
import ClientRecap from './client-recap';
import DossierClientPhoto from './dossier-client-photo';
import {receptionPhotoUsages,receptionWarnings,tableCounts,tablewareOptions} from '../../lib/book-reception';
import ClientPdfShare from './client-pdf-share';
import PrestationCalendar from '../prestation-calendar';
import {parisDay} from '../../lib/prestation-calendar';
import {dossierSearchTerms,matchesDossierSearch,dossierCalendarDates,dossierCalendarMonth} from '../../lib/prestation-search';
import {serviceAttendance,serviceExtraText} from '../../lib/service-attendance';
import {fountainText,quantityForPiece,serviceQuantities} from '../../lib/service-quantities';
import {RoadbookAutosave,saveThenLock,portalJson} from '../../lib/roadbook-autosave';
import BookAdminTabs from './book-admin-tabs';
import './book-admin.css';
import './portal.css';
type Screen='team'|'admin'|'client';
type D={guestFood?:GuestFood[];serviceNote?:string;starterIncluded?:boolean;starterInFormula?:boolean;laboBirthday?:boolean;tasting?:boolean;ownerId?:string;leaderLabel?:string;planToReview?:boolean;canGo?:boolean;approvedAt?:string;approvedBy?:string;reopened?:boolean;ratios?:{kitchen:number;service:number;hosts:number;drivers:number};editable?:boolean;occasion?:string;title?:string;displayTitle?:string;brochure?:string;custom?:boolean;missionsOpenedAt?:string;staffingAlerts?:{date:string;role:string;needed:number;remaining:number}[];staffingNeeds?:{chauffeurs?:number;chefs:number;serveurs:number|null;maitreHotel:number};stage:'signature'|'signed'|'ready';guestSource?:{total?:number;label?:string};productionPlan?:{pieceId?:string;purchased?:boolean;recipe?:string;catalogVersion?:number;label:string;unit:string;quantity:number;plannedDate?:string}[];id:string;rev:number;names:[string,string];values:Record<string,string>;locks:string[];status:'draft'|'confirmed'|'archived';goAt?:string;eventId?:string;linkedEventId?:string;planningSource?:{title:string;dates:string[];reference:string;formula?:string;guests?:number;guestLabel?:string;hours?:string};
 events:{id:string;at:string;by:string;text:string}[];proposals:{id:string;at:string;field:string;value:string;status:string;by:string}[];access?:{a?:string;b?:string};accord:{a?:string;b?:string};contracts?:{id:string;serial:number;createdAt:string}[]};
type Data={pieceRecipes?:Record<string,string>;canReassign?:boolean;leaders?:{id:string;label:string}[];leader?:boolean;laboPrep?:{missing:number;blocked:number};prepCapacityMissing?:number;logisticsMissing?:number;tastingSupport?:{prepMissing:number;prepBlocked:number;logisticsMissing:number};adoption?:{stamp:string;count:number;reused:number;missing:number};dossiers:D[];mode:Screen;actor:string;slot?:'a'|'b';invite?:string;id?:string;teamEvents?:{id:string;name:string;date:string;place:string}[]};

const df=(d:string)=>d?new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'UTC'}).format(new Date(d.slice(0,10)+'T12:00:00Z')):'À préciser';
const when=(d:string)=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(new Date(d));
const label=(key:string)=>allFields.find(x=>x.id===key)?.label??key;
const split=(x:string)=>x.split('\n').map(s=>s.trim()).filter(Boolean);
const dossierTitle=(d:D)=>d.displayTitle||d.title||d.planningSource?.title||d.names.filter(Boolean).join(' & ');
const stringValue=(x:string)=>x||'';
function Card({title,children}:{title:string;children:ReactNode}){return <section className="pc-card"><h2>{title}</h2>{children}</section>}
function Status({status,tasting,client}:{status:D['stage'];tasting?:boolean;client?:boolean}){return <span className={'pc-status '+status}>{tasting?(status==='ready'?'Dégustation planifiée':'Dégustation à planifier'):status==='ready'?(client?'Dossier finalisé':'Ordonnancement OK'):status==='signed'?(client?'Dossier en préparation':'Signé'):'En cours de signature'}</span>}

const parisToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function WeddingCountdown({date}:{date:string}){
 const [today,setToday]=useState(parisToday);
 useEffect(()=>{const timer=window.setInterval(()=>setToday(parisToday()),60_000);return ()=>window.clearInterval(timer)},[]);
 const days=Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86_400_000);
 if(!Number.isFinite(days)||days<0)return null;
 return <p className="pc-note">{days===0?'C’est le grand jour !':<>On se retrouve dans <strong>{days} {days===1?'jour':'jours'}</strong> pour votre mariage !</>}</p>
}
export default function Portal({screen}:{screen:Screen}){
 const access=useRef<string|null>(null);
 const [data,setData]=useState<Data|null>(null),[status,setStatus]=useState<'load'|'ok'|'closed'>('load'),[error,setError]=useState(''),[note,setNote]=useState(''),[actionBusy,setBusy]=useState(false);
 const lastData=useRef<Data|null>(null);
 const lockInFlight=useRef(false);
 function acceptData(value:Data){lastData.current=value;setData(value);}
 const [autoSaving,setAutoSaving]=useState(false),[autoSaved,setAutoSaved]=useState(false);
 const busy=actionBusy||autoSaving;
 const auto=useRef(new RoadbookAutosave());
 const autoRun=useRef<Promise<void>|null>(null);
 const [paymentRefresh,setPaymentRefresh]=useState(0);
 const [active,setActive]=useState(''),[tab,setTab]=useState<'road'|'culinary'|'review'|'links'|'contract'|'payments'|'venue'>('road'),[proposal,setProposal]=useState<string|null>(null),[invite,setInvite]=useState('');
 const [linkEvent,setLinkEvent]=useState('');
 const [prodRows,setProdRows]=useState(3),[prodDirty,setProdDirty]=useState(false);
 const dossierPane=useRef<HTMLElement|null>(null);
 const dossiersRail=useRef<HTMLElement|null>(null);
 const [backupFailed,setBackupFailed]=useState(false);
 const backupInFlight=useRef(false);
 const backupTemplates=useRef(new Map<string,Promise<ArrayBuffer>>());
 const [changed,setChanged]=useState<Record<string,string>>({});
 const pending=Object.keys(changed).length>0;
 function syncDraft(){setChanged(auto.current.draft);}
 function clearDraft(){auto.current.clear();syncDraft();setAutoSaved(false);}
 const [foodDirty,setFoodDirty]=useState(false);
 const [serviceDraft,setServiceDraft]=useState<{id:string;value:string}|null>(null);
 const d=data?.dossiers.find(x=>x.id===active)??(screen==='client'?data?.dossiers[0]:undefined);
 const [kind,setKind]=useState('Mariage'),[choice,setChoice]=useState(''),[mode,setMode]=useState('standard'),[formula,setFormula]=useState('À définir');
 const brochure=brochureForOccasion(kind,choice)??'';
 const wedding=!d?.occasion?!d?.title:d.occasion==='Mariage';
 const {road:roadFields,culinary}=dossierFields(wedding,!!d?.custom);
 const menuValues:Record<string,string>={...d?.values,...changed,...(Object.hasOwn(changed,'drinkOptions')?{cocktailSoftProvided:'',nightBar:''}:{})};
 const hasDietDetails=!!d?.guestFood?.length||dietInterviewAnswer({...d?.values,dietInterview:''})==='Oui';
 const dietAnswer=dietInterviewAnswer(menuValues,!!d?.guestFood?.length);
 const nightAnswer=nightInterviewAnswer(menuValues);
 const brunchAnswer=roadBrunchAnswer(menuValues);
 const includesStarter=!!d&&!d.tasting&&(starterInFormula(menuValues,d.planningSource?.formula)||(screen==='client'&&!Object.hasOwn(changed,'formula')&&!!d.starterInFormula));
 const courseVisible=(key:string)=>key==='brunchType'?!d?.tasting&&!isBrunchFormula(menuValues.formula||''):key==='station'&&isBrunchFormula(menuValues.formula||'')?!!menuValues.station:key==='starter'?(includesStarter||!!menuValues.starter||!!d?.custom):key==='starterOptionEnabled'?(!d?.tasting&&!includesStarter):key==='optionalStarter'?(!includesStarter):key==='amuseOptionEnabled'?!d?.tasting:true;
 const mealFields=[...culinary,...roadFields.filter(f=>f.id==='snackBarScheduled'&&!d?.tasting)].filter(f=>!['childMenuCount','childMenuDetails','welcomeLemonadeStyle','cocktailLemonadeStyle','dinnerWater','dinnerWaterSupplier'].includes(f.id)&&(f.id!=='distinctSpecialMealCount'||screen!=='client')&&!(screen!=='client'&&['vegetarianMenuCount','veganMenuCount'].includes(f.id))&&(!d?.tasting||f.id!=='formula')&&courseVisible(f.id)&&serviceFieldVisible(f.id,menuValues,!!d?.tasting)&&(f.id!=='chouxFlavours'||isChouxDessert(menuValues.dessert||'')));
 const showStarterTime=!!d&&!d.tasting&&(screen==='client'&&d.starterIncluded||starterPlanned(menuValues,d.planningSource?.formula));
 const culinaryAttendance=serviceAttendance(menuValues,d?.guestSource?.total);
 const roadExtras=screen!=='client'&&d&&!d.tasting&&!d.laboBirthday?clientExtraGuests(menuValues,d.guestSource?.total):[];
 const road=roadFields.filter(f=>!['starterTime','starterTimeEnd','starterPlace'].includes(f.id)||showStarterTime||!!menuValues[f.id]);
 const [appointmentsRefresh,setAppointmentsRefresh]=useState(0);
 const responsible=screen!=='client'&&!!data?.canReassign;
 const canCreate=responsible||(screen==='team'&&data?.leader);
 const administrator=screen!=='client'&&!!d?.editable;
 const showVenue=screen!=='client'&&(responsible||data?.leader)&&!!d&&!d.tasting&&!d.laboBirthday;
 const serviceValue=serviceDraft&&serviceDraft.id===d?.id?serviceDraft.value:(d?.serviceNote??'');
 const serviceDirty=serviceValue!==(d?.serviceNote??'');
 const missionsRestantes=responsible?data?.dossiers.filter(x=>!x.laboBirthday&&!x.tasting&&x.planningSource&&x.stage!=='signature'&&x.status!=='archived'&&!x.missionsOpenedAt).length:0;
 const signaturesRestantes=responsible?data?.dossiers.filter(x=>!x.laboBirthday&&!x.tasting&&x.planningSource&&x.stage==='signature'&&x.status!=='archived').length:0;
 useEffect(()=>{
  if(canCreate&&location.hash==='#nouveau'){
   const panel=document.querySelector<HTMLDetailsElement>('.pc-create-pane');
   if(panel){panel.open=true;panel.scrollIntoView({block:'start'});history.replaceState(null,'',location.pathname)}
  }
 },[canCreate]);
 const [dossierView,setDossierView]=useState<'calendar'|'list'>('calendar');
 const [calendarCollapsed,setCalendarCollapsed]=useState(false);
 const [calendarMonth,setCalendarMonth]=useState(()=>parisDay().slice(0,7));
 const collapsed=dossierView==='calendar'&&calendarCollapsed&&!!d;
 function showDossiers(){
  setCalendarCollapsed(false);
  window.requestAnimationFrame(()=>dossiersRail.current?.scrollIntoView({block:'start'}));
 }
 const [filter,setFilter]=useState('Tous'),[query,setQuery]=useState('');
 const [catalog,setCatalog]=useState<{version:number;items:{id:string;title:string}[]}>({version:0,items:[]});
 useEffect(()=>{if(canCreate)fetch('/api/fiches-equipe').then(r=>r.json() as Promise<typeof catalog>).then((x:typeof catalog)=>{if(x.items)setCatalog(x)}).catch(()=>setError('Catalogue indisponible.'))},[canCreate]);
 const [override,setOverride]=useState<string|null>(null);
 const separate=override===null?parts.some(p=>d?.values[p.id]):override===d?.id;
 const queue=(x:D)=>x.laboBirthday?'Ateliers':x.tasting?(x.stage==='ready'?'Transmis':'Dégustations'):x.reopened?'En révision':x.stage==='ready'?'Transmis':x.proposals.some(p=>p.status==='open')?'À arbitrer':x.stage==='signature'?'À signer':x.approvedAt?'Prêts au GO':'Accord attendu';
 const cases=(data?.dossiers??[]).filter(x=>x.status!=='archived').sort((a,b)=>a.values.date.localeCompare(b.values.date));
 const upcomingCounts=upcomingDossierCounts(cases,parisToday());
 const terms=dossierSearchTerms(query);
 const searchingCalendar=dossierView==='calendar'&&terms.length>0;
 const filteredCases=cases.filter(x=>(searchingCalendar||filter==='Tous'||queue(x)===filter)&&matchesDossierSearch(x,terms,df));
 const dossierResults=<div className="pc-list pc-dossiers-list">{filteredCases.map(x=><button type="button" key={x.id} onClick={()=>open(x.id,searchingCalendar?dossierCalendarMonth(x):undefined)} aria-controls="pc-dossier-pane" aria-pressed={x.id===d?.id}><div><strong>{dossierTitle(x)}</strong><small>{df(x.values.date)} · {x.values.place}</small></div>{canCreate?<small>{queue(x)}{x.staffingAlerts?.length?' · Équipe à vérifier':''}</small>:x.laboBirthday?<span className="pc-status">Atelier anniversaire</span>:<Status status={x.stage} tasting={x.tasting}/>}</button>)}</div>;
 const pieces=d?soldPieces(d.values,!!d.tasting,d.planningSource?.formula):[];
 const calc=d?serviceQuantities(d.values,d.guestSource?.total):undefined;
 const hints=new Map(pieces.map(piece=>[piece.id,calc&&d?quantityForPiece(piece,d.values,calc):undefined]));
 const savedPlan=withPieceIds(pieces,d?.productionPlan??[]);
 const currentPieceIds=new Set(pieces.map(piece=>piece.id));
 const uncovered=piecesWithoutFiche(pieces,savedPlan);
 const activeFiche=(id?:string)=>catalog.items.find(f=>f.id===id);
 const defaults=uncovered.filter(piece=>!savedPlan.some(line=>line.pieceId===piece.id)).map(piece=>({
  pieceId:piece.id,purchased:undefined,label:piece.label.slice(0,160),
  recipe:activeFiche(suggestedFiche(piece,data?.pieceRecipes))?.id,
  unit:hints.get(piece.id)?.unit??(piece.field==='bites'?'pièces':''),quantity:(hints.get(piece.id)?.quantity||undefined),plannedDate:undefined
 }));
 const plan=[...savedPlan,...defaults];
 const planRows=Math.min(80,Math.max(prodRows,plan.length+1));
 const writeAllowed=(screen==='client'&&data?.mode==='client')||administrator;
 async function call(a?:object){
   if(screen==='client'&&!access.current)throw Error('Ouvre le lien privé que Le Cercle t’a remis.');
   const headers:Record<string,string>={};
   if(access.current)headers.Authorization='Bearer '+access.current;
   if(a)headers['Content-Type']='application/json';
   const {response:r,data:j}=await portalJson<Data & {error?:string}>('/api/traiteur',{cache:'no-store',credentials:screen==='client'?'omit':'same-origin',headers,method:a?'POST':'GET',body:a?JSON.stringify(a):undefined});if(!r.ok)throw Object.assign(Error(j.error||'Le portail est temporairement indisponible.'),{httpStatus:r.status});
   if((screen==='admin'&&j.mode!=='admin')||(screen==='client'&&j.mode!=='client')||(screen==='team'&&j.mode==='client'))throw Error('Ce compte ne peut pas ouvrir cet espace.');
   return j as Data;
 }
 async function refresh(){
  setError('');setNote('');try{const j=await call();acceptData(j);setStatus('ok');clearDraft();setBackupFailed(false);setServiceDraft(null);setFoodDirty(false);}
  catch(e){setError(e instanceof Error?e.message:'Chargement impossible.');setStatus('closed');}
 }
 useEffect(()=>{
  if(screen==='client'){
   const f=window.location.hash.slice(1);
   if(/^(?:[0-9a-f]{64}|[A-Za-z0-9_-]{22})$/.test(f)){access.current=f;try{sessionStorage.setItem('cercle-access',f)}catch{};window.history.replaceState(null,'',window.location.pathname)}
   else {try{access.current=sessionStorage.getItem('cercle-access')}catch{}}
  }
  void refresh();
 },[screen]);
 useEffect(()=>{if(active&&screen!=='client'&&window.matchMedia('(max-width: 760px)').matches)dossierPane.current?.scrollIntoView({block:'start'});},[active,screen]);
 async function mutate(a:Record<string,unknown>,message='Enregistré.'){
  if(busy||lockInFlight.current||autoRun.current||backupInFlight.current)return false;setBusy(true);setError('');setNote('');
  try{
   const j=await call(d?{id:d.id,rev:d.rev,...a}:a);
   acceptData(j);if(a.type==='create'&&j.id){setActive(j.id);if(dossierView==='calendar')setCalendarCollapsed(true);setFilter('Tous');setQuery('');setOverride(null);setProdRows(3);setTab('road');setLinkEvent('')}
   setInvite(j.invite?window.location.origin+j.invite:'');setProposal(null);
   if(a.type==='edit'||a.type==='create'){clearDraft();setBackupFailed(false)}
   setNote(message);return true;
  }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.');return false}finally{setBusy(false)}
 }
 async function changeLock(field:string){
  if(!d||!administrator||d.status!=='draft'||actionBusy||lockInFlight.current||backupInFlight.current)return;
  // Check only changed fields, just as on a normal autosave.
  for(const key of Object.keys(auto.current.draft)){
   const input=document.getElementById('f-'+key);
   if(input instanceof HTMLInputElement&&!input.validity.valid){input.reportValidity();setError('Corrige la saisie en cours avant de modifier le verrou.');return;}
  }
  // Leave the control clickable while a save is in flight: clicking can itself
  // blur an edited field. Use the acknowledged revision, not this render's rev.
  lockInFlight.current=true;setBusy(true);setError('');setNote('');
  const dossierId=d.id,targetLocked=!d.locks.includes(field),buffer=auto.current;
  const current=()=>lastData.current?.dossiers.find(x=>x.id===dossierId&&x.editable&&x.status==='draft');
  const apply=async(snapshot:D,action:Record<string,unknown>)=>{
   const result=await call({id:snapshot.id,rev:snapshot.rev,...action});
   const next=result.dossiers.find(x=>x.id===dossierId);
   if(!next||!next.editable||next.status!=='draft')throw Error('Ce dossier n’est plus disponible en modification.');
   acceptData(result);return next;
  };
  let attemptedSave=false;
  try{
   await saveThenLock({buffer,inFlight:autoRun.current,current,field,targetLocked,syncDraft,
    save:async(snapshot,fields)=>{attemptedSave=true;const saved=await apply(snapshot,{type:'edit',fields});setBackupFailed(false);setAutoSaved(true);return saved;},
    toggle:(snapshot,field)=>apply(snapshot,{type:'lock',field})});
   setNote(targetLocked?'Champ verrouillé.':'Champ déverrouillé.');
  }catch(e){
   const detail=e instanceof Error?e.message:'Réessaie lorsque la connexion est disponible.';
   const status=(e as {httpStatus?:number})?.httpStatus;
   if(attemptedSave&&buffer.blocked&&Object.keys(buffer.draft).length&&status!==401&&status!==403)setBackupFailed(true);
   setError((buffer.blocked?'Enregistrement non confirmé. La saisie reste à l’écran. ':'Modification du verrou non confirmée. ')+detail);
  }finally{lockInFlight.current=false;setBusy(false);}
 }
 function modelFor(snapshot:D,kind:BackupKind){
  const key=backupTemplateKey(kind,backupFormula(snapshot));
  if(key==='culinary-generic')return Promise.resolve(undefined);
  const known=backupTemplates.current.get(key);if(known)return known;
  const request=fetch('/api/traiteur?modele='+kind+'&dossier='+encodeURIComponent(snapshot.id),{
   cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(6000),
  }).then(r=>{
   if(!r.ok||r.headers.get('X-Roadbook-Template')!==key)throw Object.assign(Error('Modèle du dossier indisponible.'),{httpStatus:r.status});
   return r.arrayBuffer();
  }).catch(e=>{if(backupTemplates.current.get(key)===request)backupTemplates.current.delete(key);throw e});
  backupTemplates.current.set(key,request);return request;
 }
 const currentBackupKind:BackupKind=tab==='culinary'?'culinary':'roadbook';
 useEffect(()=>{
  if(!d||!mayBackup(d,screen)||!['road','culinary'].includes(tab))return;
  void import('../../lib/backup-model-render').catch(()=>{});
  void modelFor(d,currentBackupKind).catch(()=>{});
 },[d?.id,d?.editable,d?.values.formula,d?.planningSource?.formula,tab,screen]);
 function downloadBytes(bytes:ArrayBuffer,filename:string){
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  const link=document.createElement('a');link.href=url;link.download=filename;
  document.body.appendChild(link);
  try{link.click()}finally{link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60_000)}
 }
 async function downloadBackup(snapshot:D,local:boolean,kind:BackupKind){
  const at=new Date();let bytes:ArrayBuffer;let standard=false;
  try{
   const [template,{renderBackupModel}]=await Promise.all([modelFor(snapshot,kind),import('../../lib/backup-model-render')]);
   const pdf=await renderBackupModel(template,snapshot,{at,local,kind});
   bytes=Uint8Array.from(pdf).buffer;
  }catch(e){
   if([401,403].includes((e as {httpStatus?:number})?.httpStatus??0))throw e;
   bytes=renderRoadbookBackup(snapshot,{at,local});standard=true;
  }
  let photoNotice='';
  if(kind==='roadbook'){
   if(local)photoNotice=' La copie locale n’inclut pas la photo privée du dossier.';
   else try{
    const {appendRoadbookPhoto,fetchBackupPhoto}=await import('../../lib/roadbook-backup-photo');
    const photo=await fetchBackupPhoto(snapshot.id);
    if(photo)bytes=await appendRoadbookPhoto(bytes,photo);
   }catch{
    photoNotice=' La photo privée était indisponible et n’a pas été ajoutée.';
   }
  }
  downloadBytes(bytes,backupFileName(snapshot,at,local,kind==='culinary'));
  return {standard,photoNotice};
 }
 async function prepareClientInterview(){
  if(!d||!mayBackup(d,screen)||d.tasting||d.laboBirthday||busy||backupInFlight.current||autoRun.current||Object.keys(auto.current.draft).length)return;
  backupInFlight.current=true;setBusy(true);setError('');setNote('');
  try{
   const fresh=await call();
   const saved=fresh.dossiers.find(x=>x.id===d.id);
   if(!saved||!mayBackup(saved,fresh.mode)||saved.tasting||saved.laboBirthday)throw Error('Ce compte ne peut plus exporter ce dossier.');
   if(saved.rev!==d.rev)throw Error('Le dossier a changé depuis son ouverture. Recharge la fiche et vérifie le récapitulatif avant de l’exporter.');
   const {buildClientInterview,renderClientInterview,clientInterviewFilename}=await import('../../lib/client-interview-pdf');
   const model=buildClientInterview(saved);
   const bytes=await renderClientInterview(model,new Date());
   return {bytes:Uint8Array.from(bytes).buffer,filename:clientInterviewFilename(model)};
  }finally{backupInFlight.current=false;setBusy(false)}
 }
 async function exportReceptionMenu(){
  if(!d||!receptionMenuAvailable(d)||busy||pending||autoRun.current||backupInFlight.current)return;
  setBusy(true);setError('');setNote('');
  try{
   const menu=buildReceptionMenu(d);
   const {renderReceptionMenu}=await import('../../lib/reception-menu-pdf');
   const bytes=Uint8Array.from(await renderReceptionMenu(menu)).buffer;
   downloadBytes(bytes,receptionMenuFilename(menu));
   setNote('Le menu des mariés a été téléchargé. Il est prêt à imprimer.');
  }catch(e){setError(e instanceof Error?e.message:'Impossible de préparer le menu à imprimer.')}
  finally{setBusy(false)}
 }
 async function exportClientInterview(){
  try{
   const pdf=await prepareClientInterview();
   if(!pdf)return;
   downloadBytes(pdf.bytes,pdf.filename);
   setNote('Le récapitulatif client a été téléchargé. Aucun message n’a été envoyé.');
  }catch(e){setError(e instanceof Error?e.message:'Export du récapitulatif client impossible.')}
 }
 async function downloadBlankCulinary(){
  if(!d||!mayBackup(d,screen)||busy||autoRun.current||backupInFlight.current)return;
  setBusy(true);setError('');setNote('');
  try{
   const formula=backupFormula(d),template=await modelFor(d,'culinary');
   const bytes=template??Uint8Array.from(await (await import('../../lib/backup-model-render')).blankCulinaryModel(formula)).buffer;
   downloadBytes(bytes,'Le-Cercle-Experience-Culinaire-'+formula.replace(/[<>:"/\\|?*]/g,'-')+'.pdf');
  }catch(e){setError(e instanceof Error?e.message:'Téléchargement impossible.')}finally{setBusy(false)}
 }
 async function installTemplates(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!responsible||screen!=='admin'||busy)return;
  const file=new FormData(e.currentTarget).get('pack');if(!(file instanceof File)||!file.size)return;
  setBusy(true);setError('');setNote('');
  try{
   const r=await fetch('/api/traiteur?installer-modeles=1',{method:'PUT',headers:{'Content-Type':'application/gzip'},credentials:'same-origin',body:file});
   const data=await r.json() as {error?:string;installed?:boolean};
   if(!r.ok||!data.installed)throw Error(data.error||'Installation impossible.');
   backupTemplates.current.clear();setNote('Les modèles PDF sont installés dans le stockage privé.');
  }catch(err){setError(err instanceof Error?err.message:'Installation impossible.')}finally{setBusy(false)}
 }
 async function saveBackup(){
  if(!d||!mayBackup(d,screen)||actionBusy||lockInFlight.current||backupInFlight.current)return;
  backupInFlight.current=true;setBusy(true);setError('');setNote('');setBackupFailed(false);
  let saved:D|undefined, response:Data|undefined;
  try{
   // Clicking this button may itself blur a field and start autosave. Wait for
   // its acknowledged revision before saving the remaining draft or exporting.
   if(autoRun.current)await autoRun.current;
   const base=lastData.current?.dossiers.find(x=>x.id===d.id);
   if(!base||!mayBackup(base,screen))throw Object.assign(Error('Ce compte ne peut plus exporter ce dossier.'),{httpStatus:403});
   const edits={...auto.current.draft};
   const canonical=async (action?:object)=>{
    const j=await call(action);
    const current=j.dossiers.find(x=>x.id===d.id);
    if(!mayBackup(current,j.mode))throw Object.assign(Error('Ce compte ne peut plus exporter ce dossier.'),{httpStatus:403});
    response=j;return current;
   };
   saved=await confirmedBackup(base,edits,()=>canonical(),()=>canonical({id:base.id,rev:base.rev,type:'edit',fields:edits}));
   if(response)acceptData(response);clearDraft();
   const {standard,photoNotice}=await downloadBackup(saved,false,currentBackupKind);
   setNote((standard?'Version enregistrée vérifiée. Le modèle noir et or était indisponible : la copie de secours standard a été téléchargée.':'Version enregistrée vérifiée. Le téléchargement du PDF de secours a été lancé.')+photoNotice);
  }catch(e){
   if(saved){setError('Le dossier est bien enregistré, mais le PDF n’a pas pu être téléchargé. Réessaie.');return}
   const status=(e as {httpStatus?:number})?.httpStatus;
   setBackupFailed(Object.keys(auto.current.draft).length>0&&status!==401&&status!==403);
   setError('Enregistrement en ligne non confirmé. '+(e instanceof Error?e.message:'Réessaie quand la connexion est disponible.'));
  }finally{backupInFlight.current=false;setBusy(false)}
 }
 async function saveLocalBackup(){
  if(!d||!mayBackup(d,screen)||!backupFailed||!pending||busy||backupInFlight.current)return;
  backupInFlight.current=true;setBusy(true);
  try{
   const {standard,photoNotice}=await downloadBackup({...d,values:{...d.values,...changed}},true,currentBackupKind);
   setNote((standard?'Le modèle est indisponible hors ligne. La copie locale standard a été téléchargée, sans confirmation du site.':'Téléchargement de la copie locale lancé. Les saisies à l’écran ne sont pas confirmées sur le site.')+photoNotice);
  }catch{setError('Le PDF local n’a pas pu être téléchargé. Garde cet onglet ouvert : les saisies y sont toujours visibles.')}
  finally{backupInFlight.current=false;setBusy(false)}
 }
 function set(k:string,v:string){auto.current.stage(k,v);syncDraft();}
 function queueRoadbook(keys:readonly string[],manual=false){
  if(!d||!writeAllowed||d.status!=='draft'||actionBusy||lockInFlight.current||backupInFlight.current)return;
  const buffer=auto.current;
  if(buffer.blocked&&!manual)return; // A rejected revision is never silently rebased.
  if(!keys.some(key=>Object.hasOwn(buffer.draft,key)))return;
  if(manual)buffer.blocked=false;
  buffer.enqueue(keys);
  if(autoRun.current)return;
  setAutoSaving(true);setError('');setNote('');
  const original=lastData.current?.dossiers.find(x=>x.id===d.id)??d;
  // Defer one microtask so the guard is installed even if the first batch is a no-op.
  autoRun.current=Promise.resolve().then(async()=>{
   let current=original,stored=false;
   try{
    while(true){
     const fields=buffer.next(current.values);syncDraft();
     if(!Object.keys(fields).length)break;
     const j=await call({id:current.id,rev:current.rev,type:'edit',fields});
     const saved=j.dossiers.find(x=>x.id===current.id);
     if(!saved)throw Error('Le dossier n’est plus disponible.');
     current=saved;
     buffer.received(fields);syncDraft();
     acceptData(j);stored=true;
    }
    if(stored){setBackupFailed(false);setAutoSaved(true);}
   }catch(e){
    buffer.fail();
    const status=(e as {httpStatus?:number})?.httpStatus;
    setBackupFailed(Object.keys(buffer.draft).length>0&&status!==401&&status!==403);
    setError('Enregistrement non confirmé. La saisie reste à l’écran. '+(e instanceof Error?e.message:'Réessaie avec le bouton Enregistrer.'));
   }finally{autoRun.current=null;setAutoSaving(false);}
  });
 }
 function queueOnBlur(key:string,event:FormEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>){
  if(event.currentTarget.validity.valid)queueRoadbook([key]);
 }
 useEffect(()=>{
  if(!pending&&!autoSaving&&!foodDirty)return;
  const onLeave=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  window.addEventListener('beforeunload',onLeave);
  return ()=>window.removeEventListener('beforeunload',onLeave);
 },[pending,autoSaving,foodDirty]);
 function nav(to:typeof tab){if(lockInFlight.current||backupInFlight.current||to===tab)return;if(autoRun.current){void autoRun.current.then(()=>nav(to));return}if(to!==tab&&(Object.keys(auto.current.draft).length||prodDirty||foodDirty)&&!confirm('Des modifications ne sont pas enregistrées. Changer d’onglet ?'))return;setTab(to);setFoodDirty(false);setProdDirty(false);clearDraft();setBackupFailed(false);setProposal(null);setInvite('');setError('');setNote('')}
 function open(id:string,month?:string,to:typeof tab='road'){if(lockInFlight.current||backupInFlight.current||actionBusy)return;if(autoRun.current){void autoRun.current.then(()=>open(id,month,to));return}if(id===active){if(to==='payments'&&tab!==to){if(serviceDirty&&!confirm('La note de service n’est pas enregistrée. Changer d’onglet ?'))return;nav(to)}if(month)setCalendarMonth(month);if(dossierView==='calendar'){setCalendarCollapsed(true);if(window.matchMedia('(max-width: 760px)').matches)window.requestAnimationFrame(()=>dossierPane.current?.scrollIntoView({block:'start'}))}return}if((Object.keys(auto.current.draft).length||prodDirty||serviceDirty||foodDirty)&&!confirm('Des modifications ne sont pas enregistrées. Changer de dossier ?'))return;if(month)setCalendarMonth(month);setServiceDraft(null);setFoodDirty(false);if(dossierView==='calendar')setCalendarCollapsed(true);setActive(id);setOverride(null);setProdRows(3);setProdDirty(false);setTab(to);clearDraft();setBackupFailed(false);setProposal(null);setInvite('');setError('');setNote('')}
 function field(f:Field,shortLabel?:string){
  if(!d)return null;
  const current=changed[f.id]??(d.values[f.id]||(f.id==='champenoiseFlavour'?inferredChampenoiseFlavour(menuValues):''));
  const priceFormula=backupFormula({...d,values:menuValues});
  const priceFor=(item?:string,group?:string)=>['optionalMain','optionalSides'].includes(f.id)?(item?'Sur devis':undefined):d.brochure&&d.brochure!=='Traiteur'?undefined:optionPrice(f.id,f.id==='brunch'?brunchFormula(priceFormula,menuValues.brunchType):priceFormula,item,group,!!d.tasting,!!d.custom);
  const priceTag=(price?:string)=>price?<small className="pc-option-price"> · {price}</small>:null;
  const locked=d.locks.includes(f.id);
  const fixed=Boolean(d.linkedEventId&&['date','place'].includes(f.id)&&!(f.id==='place'&&administrator&&d.planningSource&&!d.values.place));
  const inactive=actionBusy||fixed||d.status!=='draft'||!writeAllowed||(locked&&!administrator);
  if(f.id==='tablewareChoices'){
   const selected=split(current);
   return <fieldset key={f.id} className="pc-bites pc-wide"><legend>{f.label} {locked&&<span className="pc-lock">Verrouillé</span>}</legend>
    <div className="pc-checks">{tablewareOptions.map(option=><label key={option}><input type="checkbox" checked={selected.includes(option)} disabled={inactive} onChange={e=>{
     const next=tablewareOptions.filter(x=>x===option?e.target.checked:selected.includes(x));
     set(f.id,next.join('\n'));queueRoadbook([f.id]);
    }}/>{option}</label>)}</div>
    {d.values.tableware&&<p className="pc-note"><strong>Ancienne saisie : </strong>{d.values.tableware}</p>}
    {administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller':'Verrouiller'}</button>}
   </fieldset>;
  }
  if(f.id==='childMenus')return <div key={f.id} className="pc-wide">
   <ChildMenus key={d.id} value={current} oldCount={d.values.childMenuCount} oldNote={d.values.childMenuDetails} disabled={inactive} onChange={value=>{set(f.id,value);queueRoadbook([f.id]);}}/>
   {administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller les menus enfants':'Verrouiller les menus enfants'}</button>}
  </div>;
  if(f.id==='dietInterview'||f.id==='nightInterview'||f.id==='brunchInterview'||f.id==='nightLongDrinks'){
   const selected=f.id==='dietInterview'?dietAnswer:f.id==='nightInterview'?nightAnswer:f.id==='nightLongDrinks'?current:roadBrunchAnswer(menuValues);
   const onChoose=(value:string)=>{
    if(f.id==='dietInterview'&&value==='Non'&&hasDietDetails&&!confirm('Des régimes ou allergies sont déjà renseignés. Les masquer et les exclure du déroulé et du calcul des repas ? Les détails resteront enregistrés.'))return;
    set(f.id,value);queueRoadbook([f.id]);
   };
   return <fieldset key={f.id} className={'pc-bites'+(f.id==='dietInterview'?'':' pc-wide')}>
    <legend>{f.label}{locked&&<span className="pc-lock">Verrouillé</span>}</legend>
    {f.id==='dietInterview'&&<p className="pc-cocktail-note">On prévoit une solution pour chaque invité. Si besoin, on notera les régimes et allergies ensemble en fin d’entretien.</p>}
    <div className="pc-actions">{['Oui','Non'].map(value=><label key={value}><input type="radio" name={'interview-'+f.id} checked={selected===value} disabled={inactive} onChange={()=>onChoose(value)}/> {value}</label>)}</div>
    {f.id==='nightLongDrinks'&&administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller':'Verrouiller'}</button>}
   </fieldset>;
  }
  if(f.id==='distinctSpecialMealCount')return <div key={f.id} className="pc-field full">
   <label htmlFor="f-distinctSpecialMealCount">{f.label}</label>
   <input id="f-distinctSpecialMealCount" type="number" readOnly value={current} placeholder="À renseigner dans Régime alimentaire"/>
   <small>Total automatique des régimes saisis dans « Régime alimentaire ».</small>
  </div>;
  if(f.id==='dessertByCouple'&&!administrator)return current==='Oui'?<p key={f.id} className="pc-wide">{f.label}</p>:null;
  if(f.id==='snackBarScheduled'&&tab==='culinary')return <div key={f.id} className="pc-field full">
   <label className="pc-confirm-contract"><input type="checkbox" checked={snackRoadAnswer(menuValues)==='Oui'} disabled={inactive} onChange={e=>{
    set(f.id,e.target.checked?'Oui':'Non');queueRoadbook([f.id]);
   }}/> <span>Prévoir un bar à goûter</span>{locked&&<span className="pc-lock">Verrouillé</span>}</label>
   {administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller':'Verrouiller'}</button>}
   {screen==='client'&&locked&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={busy||pending} onClick={()=>setProposal(proposal===f.id?null:f.id)}>Proposer une modification</button>}
  </div>;
  if(f.id==='extraFountainOrders'||f.id==='mojitoFlavour'&&!shortLabel)return null;
  if(f.id==='trouNormandChoice')return <label key={f.id} className="pc-field">{f.label}
   <select value={current} disabled={inactive} onChange={e=>{set(f.id,e.target.value);queueRoadbook([f.id,...serviceDependencies[f.id]]);}}><option value="">À préciser…</option>{normandChoices.map(x=><option key={x}>{x}</option>)}</select></label>;
  if(f.kind==='choice'){
   const choices=roadTimelineChoiceOptions[f.id]??serviceChoiceOptions[f.id]??[];
   const selected=f.id==='snackBarScheduled'?snackRoadAnswer(menuValues):f.id==='cocktailTwoSteps'?cocktailRoadAnswer(menuValues):current;
   return <div key={f.id} className="pc-field">
    {f.id==='cocktailChampagne'&&<label><input type="checkbox" checked={selected==='Champagne'} disabled={inactive} onChange={e=>{set(f.id,e.target.checked?'Champagne':'');queueRoadbook([f.id]);}}/> Champagne au cocktail</label>}
    <label htmlFor={'f-'+f.id}>{f.label}{locked&&<span className="pc-lock">Verrouillé</span>}</label>
    <select id={'f-'+f.id} disabled={inactive} value={selected} onChange={e=>{
     set(f.id,e.target.value);queueRoadbook([f.id,...(serviceDependencies[f.id]??[])]);
    }}><option value="">À préciser…</option>{choices.map(option=><option key={option}>{option}</option>)}</select>
   </div>;
  }
  if(f.id==='personalizedFormula')return <div key={f.id} className="pc-field full">
   <label className="pc-confirm-contract"><input type="checkbox" checked={current==='Oui'} disabled={inactive} onChange={e=>{set(f.id,e.target.checked?'Oui':'');queueRoadbook([f.id]);}}/> <span>{f.label}</span>{locked&&<span className="pc-lock">Verrouillé</span>}</label>
   <p className="pc-cocktail-note">La formule du devis reste inchangée. Les choix supplémentaires sont conservés si vous décochez cette case et réapparaissent à la réouverture.</p>
   {administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller':'Verrouiller'}</button>}
  </div>;
  if(f.id==='globalDiet')return <div key={f.id} className="pc-field full">
   <label htmlFor="f-globalDiet">{f.label}{locked&&<span className="pc-lock">Verrouillé</span>}</label>
   <select id="f-globalDiet" disabled={inactive} value={current} onChange={e=>{set(f.id,e.target.value);queueRoadbook([f.id]);}}><option value="">À préciser…</option>{serviceChoiceOptions.globalDiet?.map(item=><option key={item}>{item}</option>)}</select>
   <p className="pc-cocktail-note">Exigence globale à confirmer avec Le Cercle (origine des produits, préparation et service). Indépendante des repas individuels de remplacement.</p>
   {administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller':'Verrouiller'}</button>}
  </div>;
  if(f.kind==='checkbox')return <div key={f.id} className="pc-field full">
   <label className="pc-confirm-contract"><input type="checkbox" checked={current==='Oui'} disabled={inactive} onChange={e=>{set(f.id,e.target.checked?'Oui':'');if(['dessertByCouple','cocktailWineProvided','starterOptionEnabled','amuseOptionEnabled','veganCheese','cocktailChampagneTower','dessertChampagneTower','snackEnabled','trouNormandEnabled','mignardisesEnabled','iceCreamBar','fruitBar'].includes(f.id))queueRoadbook([f.id,...(serviceDependencies[f.id]??[])]);}} onBlur={e=>queueOnBlur(f.id,e)}/> <span>{f.label}{priceTag(priceFor())}</span>{locked&&<span className="pc-lock">Verrouillé</span>}</label>
   {administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller':'Verrouiller'}</button>}
  </div>;
  if(f.id==='chouxFlavours'){
   const selected=[...new Set(split(current))];
   return <fieldset key={f.id} className="pc-bites pc-wide"><legend>Arômes des choux {locked&&<span className="pc-lock">Verrouillé</span>}</legend>
    <p className="pc-cocktail-note">Deux parfums au choix.{selected.length>maxChouxFlavours?' Cette ancienne sélection peut être réduite sans effacer les autres choix du dossier.':''}</p>
    <div className="pc-checks">{chouxFlavours.map(flavour=><label key={flavour}><input type="checkbox" checked={selected.includes(flavour)} disabled={inactive||(!selected.includes(flavour)&&selected.length>=maxChouxFlavours)} onChange={e=>{
     set(f.id,(e.target.checked?[...selected,flavour]:selected.filter(x=>x!==flavour)).join('\n'));
     queueRoadbook(['dessert',f.id]);
    }}/>{flavour}</label>)}</div>
    {administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller':'Verrouiller'}</button>}
   </fieldset>;
  }
  if(f.id==='extraBites'||f.id==='doubledBites'){
   const groups=f.id==='extraBites'?allCocktailChoices():[{title:'Pièces déjà choisies · cochez celles à doubler',items:cocktailSelection(menuValues)}];
   const selected=selectionLines(current);
   return <div key={f.id} className="pc-field full pc-cocktail"><h3>{f.label}</h3>
    {groups.map(g=><fieldset className="pc-bites" key={g.title}><legend>{g.title}</legend>
     {!g.items.length&&<p className="pc-cocktail-note">Choisissez d’abord des pièces de la formule ou des pièces supplémentaires.</p>}
     <div className="pc-checks">{g.items.map(item=><label key={item}><input type="checkbox" checked={selected.includes(item)} disabled={inactive} onChange={e=>{
      set(f.id,(e.target.checked?[...selected,item]:selected.filter(x=>x!==item)).join('\n'));
      queueRoadbook([f.id,...(serviceDependencies[f.id]??[])]);
     }}/><span>{item}{priceTag(priceFor(item,g.title))}</span></label>)}</div>
    </fieldset>)}
   </div>;
  }
  if(isMenuSelectionField(f.id)){
   const activeFormula=changed.formula??d.values.formula??'';
   const optional=f.id==='optionalMain'||f.id==='optionalSides';
   const menu=optional?optionalMealSelection(f.id as 'optionalMain'|'optionalSides',priceFormula,menuValues[f.id==='optionalMain'?'main':'sides']):menuSelectionFor(f.id,f.id==='brunch'?brunchFormula(activeFormula,menuValues.brunchType):activeFormula,!!d.custom,!!d.tasting);
   const selected=selectionLines(current);
   const allowed=menu.mode==='catalog'?menu.groups.flatMap(g=>g.items):[];
   const previous=menu.mode==='free'?[]:selected.filter(item=>!allowed.includes(item));
   const customSides=f.id==='sides'&&(d.custom||['Sur mesure','Infini'].includes(activeFormula));
   const toggle=(item:string,checked:boolean)=>{
    set(f.id,(checked?[...selected,item]:selected.filter(x=>x!==item)).join('\n'));
    queueRoadbook(['formula',...(serviceDependencies[f.id]??[]),f.id]);
   };
   const lemonStyle=f.id==='welcomeFountains'?'welcomeLemonadeStyle':
    f.id==='soft'||(f.id==='extraFountains'&&!hasLemonade(menuValues.soft))?'cocktailLemonadeStyle':undefined;
   const lemonLocked=!!lemonStyle&&d.locks.includes(lemonStyle);
   const variant=lemonStyle&&<>
    <label className="pc-lemonade-variant"><input type="checkbox" checked={menuValues[lemonStyle]==='Version limonade'} disabled={inactive||(lemonLocked&&!administrator)} onChange={e=>{
     set(lemonStyle,e.target.checked?'Version limonade':'Classique');
     queueRoadbook(['formula',...(serviceDependencies[lemonStyle]??[]),lemonStyle]);
    }}/> Version limonade</label>
    {administrator&&d.status==='draft'&&<button className="pc-inline" type="button" disabled={actionBusy} onClick={()=>void changeLock(lemonStyle)}>{lemonLocked?'Déverrouiller la variante':'Verrouiller la variante'}</button>}
   </>;
   const firstLemonade=selected.find(hasLemonade);
   const dessertSection=f.id==='dessert';
   const chouxField=dessertSection?mealFields.find(x=>x.id==='chouxFlavours'):undefined;
   const entremetsField=dessertSection?mealFields.find(x=>x.id==='entremetsNotes'):undefined;
   const entremetsChoice=entremetsField?selected.find(isEntremetsDessert):undefined;
   const macaronField=dessertSection?mealFields.find(x=>x.id==='macaronFlavours'):undefined;
   const macaronGroup=macaronField&&menu.mode==='catalog'?menu.groups.find(group=>group.items.some(item=>selected.includes(item)&&isMacaronDessert(item))):undefined;
   const chouxGroup=chouxField&&menu.mode==='catalog'?menu.groups.find(group=>group.items.some(item=>selected.includes(item)&&isChouxDessert(item))):undefined;
   const dessertPhoto=dessertSection&&hasCakeInspiration(d.values.dessert||'')&&hasCakeInspiration(menuValues.dessert||'')&&(screen==='client'||administrator)
    ?<div className="pc-wide"><DossierClientPhoto key={d.id+':inspiration'} source={'/api/traiteur/photo?usage=inspiration-dessert&dossier='+encodeURIComponent(d.id)} clientToken={screen==='client'?(access.current??undefined):undefined} initiallyOpen title="Photo d’inspiration du gâteau" description="Visible dans ce dossier uniquement, par les mariés et le responsable. Elle n’apparaît pas sur le menu imprimé." editable={writeAllowed&&d.status==='draft'&&!pending&&!autoSaving}/></div>:null;
   const champenoiseField=f.id==='extraFountains'?mealFields.find(x=>x.id==='champenoiseFlavour'):undefined;
   const soupAnchor=champenoiseField?selected.includes(champenoiseFountain)?champenoiseFountain:selected.find(isChampenoiseFountain):undefined;
   const renderOption=(item:string,legacy=false,group?:string)=>{
    const option=<label className={((['drinkOptions','cocktailSoftChoices'].includes(f.id)&&['Eau plate','Eau gazeuse'].includes(item))||(dessertSection&&['Wedding cake','Nude cake'].includes(item)))?'pc-check-separate':undefined}><input type="checkbox" checked={selected.includes(item)} disabled={inactive} onChange={e=>toggle(item,!legacy&&e.target.checked)}/><span>{dessertSection?dessertOptionLabel(item):item===champenoiseFountain?'Fontaine de soupe champenoise':item}{(optional||!legacy)&&priceTag(priceFor(item,group))}</span></label>;
    if(f.id==='extraFountains'&&selected.includes(item)){
     const orders=fountainOrders(menuValues.extraFountainOrders),key=fountainKey(item),quantityLock=d.locks.includes('extraFountainOrders');
     const mojito=mealFields.find(x=>x.id==='mojitoFlavour');
     return <div key={item} className="pc-check-separate">{option}
      <label className="pc-field">Quantité de fontaines commandées<input type="number" min={1} max={2000} step={1} aria-label={'Quantité commandée · '+item} disabled={inactive||(quantityLock&&!administrator)} value={orders[key]??''} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=1&&n<=2000)orders[key]=n;else if(!e.target.value)delete orders[key];else return;set('extraFountainOrders',Object.keys(orders).length?JSON.stringify(orders):'');}} onBlur={e=>queueOnBlur('extraFountainOrders',e)}/></label>
      {champenoiseField&&item===soupAnchor&&field(champenoiseField)}
      {mojito&&item===mojitoFountain&&field(mojito,'Parfum du mojito')}
      {lemonStyle&&item===firstLemonade&&variant}
     </div>;
    }
    if(entremetsField&&entremetsChoice===item)return <div key={item} className="pc-check-separate">{option}{field(entremetsField)}</div>;
    return lemonStyle&&hasLemonade(item)?<div key={item} className="pc-lemonade-row">{option}{item===firstLemonade&&variant}</div>:<Fragment key={item}>{option}</Fragment>;
   };
   const options=<>
    {menu.notice&&<p className="pc-cocktail-note">{menu.notice}</p>}
    {menu.mode==='free'&&<><textarea rows={3} maxLength={1400} aria-label={f.label} disabled={inactive} value={current} onChange={e=>set(f.id,e.target.value)} onBlur={e=>queueOnBlur(f.id,e)}/>
     {lemonStyle&&firstLemonade&&<div className="pc-lemonade-row"><span>{firstLemonade}</span>{variant}</div>}</>}
    {menu.mode==='catalog'&&menu.groups.map(group=>{
     const count=group.items.filter(item=>selected.includes(item)).length;
     return <fieldset className="pc-bites" key={group.label}>
      <legend>{group.label}{group.limit?' · '+group.limit+' au choix':''}</legend>
      {group.limit&&count>group.limit&&<p className="pc-cocktail-note">Choix au-delà de la formule, à vérifier avec le devis.</p>}
      {f.id==='station'&&(!d.brochure||d.brochure==='Traiteur')&&!!extraAnimationPrice(priceFormula,group.label,group.limit)&&<p className="pc-cocktail-note">{extraAnimationPrice(priceFormula,group.label,group.limit)}</p>}
      <div className="pc-checks">{group.items.filter(item=>f.id!=='drinkOptions'||item!=='Bar de nuit').map(item=>renderOption(item,false,group.label))}</div>
      {chouxGroup===group&&chouxField&&field(chouxField)}
      {macaronGroup===group&&macaronField&&field(macaronField)}
     </fieldset>;
    })}
    {customSides&&<label className="pc-field">Autres accompagnements convenus au devis<textarea rows={2} maxLength={1200} disabled={inactive} defaultValue={previous.join('\n')} key={d.id+':autres-accompagnements'} onBlur={e=>{set(f.id,[...selected.filter(item=>allowed.includes(item)),...selectionLines(e.target.value)].join('\n'));queueRoadbook(['formula',f.id]);}}/></label>}
    {!customSides&&!!previous.length&&<fieldset className="pc-bites"><legend>{optional?'Choix antérieurs à vérifier (hors dotation ou déjà inclus)':'Choix précédents, hors carte actuelle'}</legend><div className="pc-checks">{previous.filter(item=>f.id!=='drinkOptions'||item!=='Bar de nuit').map(item=>renderOption(item,true))}</div></fieldset>}
    {!chouxGroup&&chouxField&&field(chouxField)}
    {!macaronGroup&&macaronField&&field(macaronField)}
    {menu.mode==='free'&&entremetsField&&field(entremetsField)}
    {dessertPhoto}
   </>;
   return <div key={f.id} className="pc-field full pc-cocktail">
    <h3>{f.label} {locked&&<span className="pc-lock">Verrouillé</span>}</h3>
    {options}
    {administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller':'Verrouiller'}</button>}
   </div>;
  }
  if(f.kind==='checklist'){
   const catalog=d.tasting?{mode:'catalog' as const,groups:allCocktailChoices().map(g=>({...g,included:0,extra:undefined})),notice:'Carte complète de dégustation. Aucun choix n’est lié à une formule.'}:cocktailFor(changed.formula??d.values.formula??'');
   const selected=[...new Set(split(current))];
   const allowed=catalog.mode==='catalog'?catalog.groups.flatMap(g=>g.items):[];
   const previous=catalog.mode==='custom'?[]:selected.filter(x=>!allowed.includes(x));
   // Switching formula previews the corresponding catalogue immediately; past choices are not silently erased.
   const toggle=(b:string,yes:boolean)=>set(f.id,(yes?[...selected,b]:selected.filter(x=>x!==b)).join('\n'));
   return <div key={f.id} className="pc-field full pc-cocktail"><h3>Pièces cocktail</h3><p className="pc-cocktail-note">{catalog.notice}</p>
    {catalog.mode==='custom'&&<textarea aria-label="Pièces cocktail sur mesure" disabled={inactive} rows={3} maxLength={1400} value={current} onChange={e=>set(f.id,e.target.value)} onBlur={e=>queueOnBlur(f.id,e)} placeholder="Une pièce par ligne"/>}
    {catalog.mode==='catalog'&&catalog.groups.map(g=>{
     const n=g.items.filter(x=>selected.includes(x)).length;
     return <fieldset key={g.title} className="pc-bites"><legend>{g.title}{d.tasting?'':' · '+(g.included?g.included+' choix inclus':'En option')}</legend>
      <p className="pc-cocktail-note">{n} cochée{n===1?'':'s'}{g.included&&n>g.included?' · '+(n-g.included)+' au-delà de la dotation':''}{g.extra?' · '+g.extra:''}</p>
      <div className="pc-checks">{g.items.map(b=><label key={b}><input type="checkbox" disabled={inactive} checked={selected.includes(b)} onChange={e=>toggle(b,e.target.checked)} onBlur={e=>queueOnBlur(f.id,e)}/>{b}</label>)}</div></fieldset>;
    })}
    {!!previous.length&&<fieldset className="pc-bites"><legend>Choix précédents, hors carte actuelle</legend><p className="pc-cocktail-note">Décochez-les si le devis ne les prévoit plus. Ils ne sont pas comptés dans la dotation.</p><div className="pc-checks">{previous.map(b=><label key={b}><input type="checkbox" disabled={inactive} checked onChange={()=>{toggle(b,false);queueRoadbook([f.id]);}}/>{b}</label>)}</div></fieldset>}
    {administrator&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller les pièces':'Verrouiller les pièces'}</button>}
   </div>
  }
  return <div key={f.id} className={'pc-field '+(f.kind==='long'?'full':'')}>
   <label htmlFor={'f-'+f.id}>{shortLabel||f.label}{locked&&<span className="pc-lock">Verrouillé</span>}</label>
   {f.kind==='long'?<textarea id={'f-'+f.id} disabled={inactive} rows={3} maxLength={1400} value={current} onChange={e=>set(f.id,e.target.value)} onBlur={e=>queueOnBlur(f.id,e)}/>
   :f.kind==='menu'?<select id={'f-'+f.id} disabled={inactive} value={current||'À définir'} onChange={e=>set(f.id,e.target.value)} onBlur={e=>queueOnBlur(f.id,e)}>{offers(d.brochure).map(s=><option key={s}>{s}</option>)}</select>
   :<><input id={'f-'+f.id} aria-label={shortLabel?f.label:undefined} placeholder={/^stationName[23]?$/.test(f.id)?timelineDetail(menuValues,f.id==='stationName'?'stationTime':'stationTime'+f.id.at(-1)):undefined} type={f.kind} min={f.id==='veganCheeseCount'?1:f.kind==='number'?0:undefined} max={f.kind==='number'?2000:undefined} disabled={inactive} value={current} required={f.required&&!inactive} maxLength={230}
      aria-describedby={f.id==='allergyGuestCount'?'book-allergy-count-help':undefined}
      list={d.values.formula==='Osmose'&&suggestions[f.id]?'options-'+f.id:undefined} onChange={e=>set(f.id,e.target.value)} onBlur={e=>queueOnBlur(f.id,e)}/>
      {d.values.formula==='Osmose'&&suggestions[f.id]&&<datalist id={'options-'+f.id}>{suggestions[f.id].map(x=><option key={x} value={x}/>)}</datalist>}</>}
   {f.id==='allergyGuestCount'&&<small id="book-allergy-count-help">Compter chaque personne une seule fois, même si elle a plusieurs allergies ou un menu végé.</small>}
   {administrator&&!fixed&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={actionBusy} onClick={()=>void changeLock(f.id)}>{locked?'Déverrouiller':'Verrouiller'}</button>}
   {screen==='client'&&!fixed&&locked&&d.status==='draft'&&<button type="button" className="pc-inline" disabled={busy||pending} onClick={()=>setProposal(proposal===f.id?null:f.id)}>Proposer une modification</button>}
  </div>
 }
 function receptionPhoto(usage:keyof typeof receptionPhotoUsages){
  if(!d||d.tasting||d.laboBirthday)return null;
  return <div className="pc-wide"><DossierClientPhoto key={d.id+':'+usage}
   source={'/api/traiteur/photo?usage='+usage+'&dossier='+encodeURIComponent(d.id)}
   clientToken={screen==='client'?(access.current??undefined):undefined}
   title={receptionPhotoUsages[usage]} description="Image JPEG, PNG ou WebP, réservée à ce dossier. Elle n’apparaît pas dans les PDF."
   editable={writeAllowed&&d.status==='draft'&&!pending&&!autoSaving}/></div>;
 }
 function roadField(f:Field){
  if(tableCounts.some(([id])=>id===f.id))return f.id===tableCounts[0][0]?<fieldset key="tables" className="pc-time-pair pc-wide"><legend>Tables</legend>
   <div className="pc-grid">{tableCounts.flatMap(([id])=>road.filter(x=>x.id===id).map(x=>field(x)))}
    {d?.values.linen&&<p className="pc-note pc-wide"><strong>Ancienne saisie (nappage) : </strong>{d.values.linen}</p>}
    {receptionPhoto('implantation-salle')}
   </div>
  </fieldset>:null;
  if(f.id==='decor'&&!d?.tasting&&!d?.laboBirthday)return <fieldset key="deco" className="pc-time-pair pc-wide"><legend>Décoration</legend>
   <div className="pc-grid">{field(f)}{receptionPhoto('inspiration-deco-table')}
    <details className="pc-note pc-wide pc-deco-reminders">
     <summary>Bougies et déco DIY : à savoir</summary>
     {receptionWarnings.map(text=><p key={text}>{text}</p>)}
    </details>
   </div>
  </fieldset>;

  return field(f);
 }
 function roadTimeline(){
  if(!d)return null;
  const byId=new Map(roadFields.map(f=>[f.id,f]));
  const rows=roadTimelineRows(menuValues,{wedding,starter:showStarterTime,formula:backupFormula({...d,values:menuValues})});
  const short=(f:Field)=>f.kind==='time'?(f.id==='serviceFinishTime'?'Heure':f.id.endsWith('End')?'Fin':'Début'):
   f.kind==='date'?(f.id==='welcomeDate'?'Date de début':f.id==='welcomeEndDate'?'Date de fin':'Date'):
   ['photoLocation'].includes(f.id)||f.id.endsWith('Place')||/Place[23]$/.test(f.id)?'Lieu':undefined;
  const rowFields=(ids:readonly string[])=>ids.map(id=>id==='brunchInterview'?field(allFields.find(f=>f.id===id)!):byId.has(id)?field(byId.get(id)!,short(byId.get(id)!)):null);
  const mairie=rows.find(row=>row.id==='mairie');
  return <>{mairie&&<fieldset className="pc-time-pair pc-wide"><legend>Mairie · informations séparées</legend><div className="pc-grid">{rowFields(mairie.fields)}</div></fieldset>}
   <section className="pc-wide pc-road-timeline" aria-label="Horaires et lieux"><h3>Horaires et lieux</h3>
    {rows.filter(row=>row.id!=='mairie').map(row=><fieldset key={row.id} className="pc-time-pair"><legend>{row.title}</legend><div className="pc-grid">{rowFields(row.fields)}</div></fieldset>)}
   </section>
  </>;

 }
 function save(e:FormEvent){e.preventDefault();queueRoadbook(Object.keys(auto.current.draft),true);}
 const hero=screen==='admin'?'Administration Traiteur':screen==='team'?'Espace expérience culinaire':'Votre réception';
 return <main className={"pc "+(screen==='client'?'pc-client':'pc-staff')}>
  <div className="pc-banner"><div className="pc-brand"><img src="/traiteur-marque/le-cercle.png" alt="Le Cercle-Project" width="56" height="56"/><span aria-hidden="true">LE CERCLE-PROJECT</span></div>{screen!=='client'&&<nav aria-label="Espaces du Cercle"><a href="/traiteur" aria-current={screen==='team'?'page':undefined}>Espace expérience culinaire</a><a href="/">Espace équipe</a>{(responsible||data?.leader)&&<a href="/traiteur/lieux">Lieux de réception</a>}{data?.mode==='admin'&&<a href="/geoffroy" aria-current={screen==='admin'?'page':undefined}>Administration Traiteur</a>}</nav>}</div>
  <div className="pc-container">
   <div className="pc-hero"><p className={screen==='client'?'pc-script':undefined}>{screen==='client'?'Votre espace privé':<>LE CERCLE-PROJECT · TRAITEUR</>}</p><h1>{hero}</h1><p>{screen==='client'?'Préparez votre réception avec Le Cercle. Retrouvez ici le déroulé et vos choix culinaires.':screen==='admin'?'Supervisez tous les dossiers et gérez les contrats, les accès clients et les actions en lot.':canCreate?'Consultez tous les dossiers, puis pilotez les prestations qui vous sont attribuées.':'Consultez les prestations, le déroulé et les choix culinaires en lecture seule.'}</p></div>
   {status==='load'&&<p role="status">Ouverture de l’espace…</p>}
   {status==='closed'&&<Card title="Accès privé"><p role="alert">{error}</p>{screen!=='client'&&<a href="/">Se connecter à l’espace Équipe</a>}{screen==='client'&&<p>Si le lien a été renouvelé ou a expiré, demande un nouveau lien à ton interlocuteur au Cercle.</p>}</Card>}
   {status==='ok'&&responsible&&screen==='admin'&&<BookAdminTabs/>}
   {status==='ok'&&responsible&&screen==='admin'&&<AppointmentsOverview refreshKey={appointmentsRefresh} onOpen={(id,to)=>{const target=data?.dossiers.find(x=>x.id===id);if(target){if(id===active&&tab!==to)nav(to);else open(id,dossierCalendarMonth(target),to);window.requestAnimationFrame(()=>((to==='road'?document.getElementById('pc-client-appointments'):null)??dossierPane.current)?.scrollIntoView({block:'start'}));}}}/>}
   {status==='ok'&&responsible&&screen==='admin'&&<PaymentsOverview disabled={busy} refreshKey={paymentRefresh} onOpen={id=>{const target=data?.dossiers.find(x=>x.id===id);if(target){open(id,dossierCalendarMonth(target),'payments');window.requestAnimationFrame(()=>dossierPane.current?.scrollIntoView({block:'start'}));}}}/>}
   {status==='ok'&&data&&<div className={screen==='client'?'pc-client-dossier':'pc-workspace'+(dossierView==='calendar'?' pc-calendar-workspace':'')+(collapsed?' pc-calendar-collapsed':'')}>
    {responsible&&screen==='admin'&&<details className="pc-template-install"><summary>Modèles PDF de secours</summary>
     <form onSubmit={installTemplates}><label>Pack de modèles vierges (.gz)<input type="file" name="pack" accept=".gz,application/gzip" required/></label>
     <button type="submit" disabled={busy}>Installer le pack privé</button></form>
    </details>}
    {screen!=='client'&&<section className="pc-presta-totals" aria-label="Dossiers à venir, options incluses"><p>Dossiers à venir · options incluses</p><dl><div><dt>Mariages</dt><dd>{upcomingCounts.weddings}</dd></div><div><dt>Brunchs</dt><dd>{upcomingCounts.brunches}</dd></div></dl></section>}
    {responsible&&<details className="pc-card pc-wide"><summary>Fiches du catalogue cocktail</summary>
     {catalog.version?<>
      <p>Les correspondances proposées se vérifient ensuite dans le plan de chaque prestation.</p>
      <form className="pc-grid" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void mutate({type:'link-piece-recipe',label:f.get('piece'),recipe:f.get('recipe'),catalogVersion:catalog.version},'Correspondance enregistrée.')}}>
       <label>Pièce de la carte<select required name="piece"><option value="">Choisir…</option>{catalogueCocktailLabels().map(label=><option key={label}>{label}</option>)}</select></label>
       <label>Fiche technique<select required name="recipe"><option value="">Choisir…</option>{catalog.items.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
       <button disabled={busy||pending||prodDirty}>Enregistrer la correspondance</button>
       <a href="/fiches-equipe" target="_blank" rel="noreferrer">Ouvrir la bibliothèque des fiches</a>
      </form>
      <ul>{catalogueCocktailLabels().map(label=>{
       const fiche=activeFiche(suggestedFiche({id:'',label,field:'bites',section:''},data?.pieceRecipes));
       return <li key={label}>{label} · {fiche?<a href={'/fiches-equipe?id='+fiche.id+'&version='+catalog.version} target="_blank" rel="noreferrer">{fiche.title}</a>:<strong>Fiche à relier</strong>}</li>;
      })}</ul>
     </>:<p>Chargement de la bibliothèque…</p>}
    </details>}
    {canCreate&&<section className="pc-dashboard" aria-label="Suivi des dossiers">{['Tous','À signer','À arbitrer','Accord attendu','Prêts au GO','Ateliers','Dégustations','En révision','Transmis'].map(k=><button key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}><strong>{cases.filter(x=>k==='Tous'||queue(x)===k).length}</strong>{k}</button>)}</section>}
    {screen!=='client'&&<aside className="pc-dossiers-rail" ref={dossiersRail} aria-label="Choisir une prestation">
     {dossierView==='calendar'&&d&&<button type="button" className="pc-toggle-calendar" aria-controls="pc-dossiers-controls" aria-expanded={!collapsed} onClick={()=>setCalendarCollapsed(!collapsed)}>{collapsed?'Afficher le calendrier':'Replier le calendrier'}</button>}
     <div id="pc-dossiers-controls" hidden={collapsed}>
     <Card title="Dossiers traiteur">
      {!data.dossiers.length&&<p>Aucun dossier pour le moment.</p>}
      <input type="search" aria-label="Rechercher un dossier" placeholder="Nom, lieu, date…" value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="presta-cal-controls" aria-label="Affichage des dossiers"><button type="button" aria-pressed={dossierView==='calendar'} onClick={()=>setDossierView('calendar')}>Calendrier</button><button type="button" aria-pressed={dossierView==='list'} onClick={()=>setDossierView('list')}>Liste</button></div>
      {searchingCalendar&&<section aria-label="Résultats de recherche dans tous les mois"><p role="status">{filteredCases.length===0?'Aucune prestation trouvée, tous mois et statuts confondus.':filteredCases.length===1?'1 prestation trouvée, tous mois et statuts confondus.':filteredCases.length+' prestations trouvées, tous mois et statuts confondus.'}</p>{dossierResults}</section>}
      {dossierView==='calendar'?<PrestationCalendar entries={filteredCases.map(x=>({id:x.id,title:dossierTitle(x),dates:dossierCalendarDates(x),option:x.stage==='signature'}))} selected={d?.id} controls="pc-dossier-pane" onSelect={open} visibleMonth={calendarMonth} onMonthChange={setCalendarMonth}/>:dossierResults}
     </Card>
     {canCreate&&<details className="pc-create-pane"><summary>Créer un dossier</summary><Card title="Nouveau dossier"><form className="pc-create" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const form=e.currentTarget;void mutate({...Object.fromEntries(f),type:'create',kind,brochure,mode,formula,eventId:linkEvent},linkEvent?'Le dossier est lié à la prestation existante.':'Le dossier est créé. L’option apparaît en gris dans le planning.').then(ok=>{if(ok){form.reset();setMode('standard');setFormula('À définir');setChoice('');setKind('Mariage');form.closest('details')?.removeAttribute('open')}})}}>
      <label>Type d’événement<select value={kind} onChange={e=>{setKind(e.target.value);setChoice('');setFormula('À définir');setMode('standard')}}>{occasions.map(k=><option key={k}>{k}</option>)}</select></label>
      {kind==='Autre événement'&&<label>Préciser l’occasion<input required name="occasion" maxLength={80} placeholder="Réunion de famille"/></label>}
      {kind!=='Mariage'&&<label>Titre au planning<input required name="title" maxLength={120} placeholder={kind==='Séminaire'?'Séminaire · Société':kind===receptionBirthdayKind?'Les 40 ans de Léa':'Titre de la prestation'}/></label>}
      <label>{kind==='Mariage'?'Prénom 1':'Contact principal'}<input name="a" required maxLength={80}/></label>
      <label>{kind==='Mariage'?'Prénom 2':'Second contact (facultatif)'}<input name="b" required={kind==='Mariage'} maxLength={80}/></label>
      <label>Plaquette<select required disabled={kind!=='Autre événement'} value={brochure} onChange={e=>{setChoice(e.target.value);setFormula('À définir')}}><option value="">Choisir…</option>{brochures.map(b=><option key={b}>{b}</option>)}</select></label>
      {kind!=='Dégustation'&&<><label>Prestation personnalisée<select value={mode} onChange={e=>{setMode(e.target.value);setFormula('À définir')}}><option value="standard">Non · formule classique</option><option value="copy">Copier une formule</option><option value="blank">Partir de zéro</option></select></label>
      {mode!=='blank'&&<label>{mode==='copy'?'Formule à copier':'Formule du devis'}<select disabled={!brochure} required value={mode==='copy'&&formula==='À définir'?'':formula} onChange={e=>setFormula(e.target.value)}>{mode==='copy'&&<option value="">Choisir…</option>}{offers(brochure).filter(v=>mode!=='copy'||!['À définir','Sur mesure'].includes(v)).map(v=><option key={v}>{v}</option>)}</select></label>}
      {mode!=='standard'&&(mode==='blank'||formula!=='À définir')&&<div key={mode+formula+kind} className="pc-custom">
       <label>Nom de la prestation personnalisée<input required name="customTitle" maxLength={230} defaultValue={mode==='copy'?formula:''}/></label>
       <label>Contenu de la prestation<textarea name="customDetails" required rows={5} maxLength={1400} defaultValue={mode==='copy'?templateText(formula):''}/></label>
       <small>Les adaptations restent dans ce dossier. Le modèle d’origine est conservé.</small>
      </div>}
      </>}{!!data.teamEvents?.length&&<label className="pc-wide">Lier à une prestation déjà planifiée (facultatif)<select value={linkEvent} onChange={e=>setLinkEvent(e.target.value)}><option value="">Nouvelle prestation</option>{data.teamEvents.map(x=><option key={x.id} value={x.id}>{df(x.date)} · {x.name}</option>)}</select></label>}
      {!linkEvent&&<><BookCreateDate/><label>Lieu<input name="place" required maxLength={230}/></label></>}
      <button className="pc-primary" disabled={busy||pending||prodDirty}>Créer le brouillon</button>
     </form>{responsible&&<><hr/><p>Reprendre le calendrier dans Traiteur : les dossiers restent non validés et aucun message n’est envoyé.</p>
     <button type="button" disabled={busy||pending} onClick={()=>void mutate({type:'prepare-planning'},'Aperçu prêt. Aucun changement enregistré.')}>Prévisualiser la reprise</button>
     {data.adoption&&<p>{data.adoption.count} dossiers à reprendre, dont {data.adoption.reused} à rattacher et {data.adoption.missing} avec des informations manquantes.</p>}
     {!!data.adoption?.count&&<button type="button" disabled={busy||pending} onClick={()=>{if(confirm('Créer les dossiers non validés sans envoyer de message et sans perdre les données Équipe ?'))void mutate({type:'adopt-planning',stamp:data.adoption?.stamp},'Les dossiers sont dans Traiteur, en attente de validation.') }}>Créer les dossiers Traiteur</button>}
     </>}</Card></details>}
     </div>
    </aside>}
    <section className="pc-dossier-pane" id="pc-dossier-pane" ref={dossierPane} aria-label="Fiche de prestation">
    {screen!=='client'&&d&&<button type="button" className="pc-back-list" onClick={showDossiers}>{dossierView==='calendar'?'Revenir au calendrier':'Revenir à la liste'}</button>}
    {responsible&&!!signaturesRestantes&&<div className="pc-note"><button type="button" disabled={busy||pending} onClick={()=>{if(confirm('Enregistrer les signatures déjà confirmées pour les 53 dossiers repris ? Aucune production ni invitation ne partira.'))void mutate({type:'record-import-signatures'},'Signatures enregistrées : les équipes peuvent être constituées.')}}>Marquer les 53 dossiers repris comme signés</button></div>}
    {responsible&&data?.laboPrep&&<div className="pc-note">
     <strong>Mise en place au Labo</strong> · {data.laboPrep.missing} mission(s) à ouvrir · 4 places par mission automatique
     {!!data.prepCapacityMissing&&<p>{data.prepCapacityMissing} mission(s) existante(s) à passer à 4 places. <button type="button" disabled={busy||pending} onClick={()=>{if(confirm('Passer à 4 places les missions automatiques de mise en place à venir, sans modifier les inscrits, horaires ni autres postes ?'))void mutate({type:'expand-prep-capacity'},'Les capacités des missions automatiques de mise en place sont passées à 4 places.')}}>Passer les mises en place à 4 places</button></p>}
     {!!data.laboPrep.blocked&&<p role="status">{data.laboPrep.blocked} mission(s) non ouvertes : un atelier occupe déjà le Labo.</p>}
     {!!data.laboPrep.missing&&<button type="button" disabled={busy||pending} onClick={()=>{if(confirm('Ouvrir les missions manquantes de mise en place, sans horaire, pour les prestations signées ?'))void mutate({type:'open-labo-prep'},'Les missions de mise en place sans conflit sont ouvertes.')}}>Ouvrir les missions de mise en place</button>}
    </div>}
    {responsible&&!!data.logisticsMissing&&<div className="pc-note"><strong>Logistique :</strong> {data.logisticsMissing} mission(s) à ouvrir <button type="button" disabled={busy||pending} onClick={()=>{if(confirm('Ouvrir les missions logistiques manquantes des prestations signées ?'))void mutate({type:'open-logistics'},'Les missions logistiques manquantes sont ouvertes.')}}>Ouvrir les missions de logistique</button></div>}
    {responsible&&data?.tastingSupport&&<div className="pc-note">
     <strong>Dégustations : préparation</strong> · {data.tastingSupport.prepMissing} mission(s) cuisine à ouvrir (J−3, J−2, J−1) · {data.tastingSupport.logisticsMissing} mission(s) logistique à ouvrir (J−1).
     {!!data.tastingSupport.prepBlocked&&<p role="status">{data.tastingSupport.prepBlocked} mission(s) cuisine non ouvertes : un atelier occupe déjà le Labo.</p>}
     {(data.tastingSupport.prepMissing+data.tastingSupport.logisticsMissing)>0&&<button type="button" disabled={busy||pending} onClick={()=>{if(confirm('Ouvrir uniquement les missions manquantes des dégustations planifiées : mise en place cuisine à J−3, J−2 et J−1 (hors conflits Labo), logistique à J−1, sans horaire ?'))void mutate({type:'open-tasting-missions'},'Les missions de préparation des dégustations sans conflit sont ouvertes.')}}>Ouvrir les missions des dégustations</button>}
    </div>}
    {responsible&&!!missionsRestantes&&<div className="pc-note"><button type="button" disabled={busy||pending} onClick={()=>{if(confirm('Ouvrir les missions des dossiers signés repris, sur la date de chaque prestation et sans horaires ?'))void mutate({type:'open-import-staffing'},'Les missions des dossiers signés sont ouvertes sans horaires.')}}>Ouvrir les missions des 53 dossiers signés</button></div>}
    {!d&&screen!=='client'&&<Card title="Fiche de prestation"><p>Sélectionnez une prestation {dossierView==='calendar'?'dans le calendrier':'dans la liste'} pour ouvrir sa fiche.</p></Card>}
    {error&&<p className="pc-alert" role="alert">{error} <button type="button" disabled={busy} onClick={()=>{if(lockInFlight.current||autoRun.current)return;if((!pending&&!serviceDirty)||confirm('Recharger sans les modifications en cours ?'))void refresh()}}>Recharger</button></p>}
    {note&&<p className="pc-note" role="status">{note}</p>}
    {d&&<>
     <div className="pc-head"><div><h2>{dossierTitle(d)}</h2><p className={screen==='client'?undefined:'pc-note pc-dossier-summary'}>{screen==='client'?<>{df(d.values.date)} · {d.values.place}</>:[df(d.values.date),d.values.place?.trim()||'Lieu à préciser',...dossierHeadingDetails({...d,values:menuValues})].join(' · ')}</p></div>{d.laboBirthday?<span className="pc-status">Atelier anniversaire</span>:<Status status={d.stage} tasting={d.tasting} client={screen==='client'}/>}</div>
     {screen!=='client'&&<DossierAlerts screen={screen} groups={dossierAlerts({...d,values:menuValues})} tab={tab} onNavigate={nav}/>}
     {screen==='client'&&d.stage==='ready'&&!d.tasting&&(!d.occasion||d.occasion==='Mariage')&&!d.title&&<WeddingCountdown date={d.values.date}/>}
     {screen!=='client'&&<p className="pc-context">{administrator?'Modification autorisée':'Lecture seule'} · {d.leaderLabel??'Leader expérience non attribué'}</p>}
     {administrator&&d.status==='draft'&&!d.laboBirthday&&<details className="pc-rename" key={'rename:'+d.id+':'+(d.displayTitle??'')}><summary>Renommer le dossier</summary>
      <form className="pc-create" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void mutate({type:'rename',title:f.get('title')},'Nom du dossier enregistré.')}}>
       <label>Nouveau nom du dossier<input name="title" defaultValue={dossierTitle(d)} maxLength={120} required/></label>
       <button type="submit" disabled={busy||pending||prodDirty}>Enregistrer le nom</button>
      </form><small>Ce nom est utilisé dans l’espace Traiteur, pas dans l’espace des mariés.</small>
     </details>}
     {responsible&&<form className="pc-create" key={d.id+':'+(d.ownerId??'')} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void mutate({type:'assign-leader',leaderId:f.get('leaderId')},'Leader expérience attribué.')}}>
      <label>Leader expérience<select required name="leaderId" defaultValue={data.leaders?.some(x=>x.id===d.ownerId)?d.ownerId:''}>
       <option value="">Choisir un Leader actif</option>{data.leaders?.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}
      </select></label><button disabled={busy||pending||!data.leaders?.length}>Enregistrer le Leader</button>
     </form>}
     {d.occasion&&<p className="pc-context">{d.occasion} · Plaquette {d.brochure}{d.custom?' · '+d.values.customTitle:''}</p>}
     {administrator&&d.planningSource&&d.status==='draft'&&!d.access?.a&&!d.access?.b&&<form className="pc-create" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void mutate({type:'set-planning-names',a:f.get('a'),b:f.get('b')});}}><label>Prénom 1<input name="a" defaultValue={d.names[0]} key={d.id+'a'} required maxLength={80}/></label><label>Prénom 2<input name="b" defaultValue={d.names[1]} key={d.id+'b'} required maxLength={80}/></label><button disabled={busy||pending}>Enregistrer les prénoms</button></form>}
     <nav className="pc-tabs" aria-label="Dossier">
       <button aria-pressed={tab==='road'} onClick={()=>nav('road')}>Roadbook</button>
       <button aria-pressed={tab==='culinary'} onClick={()=>nav('culinary')}>Expérience culinaire</button>
       <button aria-pressed={tab==='review'} onClick={()=>nav('review')}>{administrator?'Validation et historique':'Récapitulatif'}</button>
       {(responsible||data.leader)&&!d.tasting&&!d.laboBirthday&&<button aria-pressed={tab==='venue'} onClick={()=>nav('venue')}>Lieu de réception</button>}
       {administrator&&<button aria-pressed={tab==='links'} onClick={()=>nav('links')}>Accès clients</button>}
       {responsible&&!d.tasting&&!d.laboBirthday&&d.status!=='archived'&&!/^atelier(?:$|[ ·:\-])/i.test(d.planningSource?.title||d.title||d.occasion||'')&&<button aria-pressed={tab==='payments'} onClick={()=>nav('payments')}>Paiements</button>}
       {responsible&&!d.tasting&&!d.laboBirthday&&<button aria-pressed={tab==='contract'} onClick={()=>nav('contract')}>Contrat PDF</button>}
       {(tab==='road'||tab==='culinary')&&writeAllowed&&d.status==='draft'&&<button type="submit" form="pc-roadbook-edit" className="pc-primary pc-save-top" disabled={busy||!pending}>Enregistrer</button>}
     </nav>
     {(tab==='road'||tab==='culinary')&&<Card title={tab==='road'?'Roadbook':'Expérience culinaire'}>
      {tab==='culinary'&&<p>{d.tasting?'Choisissez librement les fontaines, pièces, plats, accompagnements et desserts à déguster.':'Indiquez les choix du devis. Les suppléments affichés sont les repères de la plaquette ; seules les options et les quantités du devis signé font foi.'}</p>}
      {tab==='road'&&d.guestSource&&<p className="pc-note"><strong>Convives prévus (tableau des prestations) : </strong>{d.guestSource.total??'À confirmer'}{d.guestSource.label&&d.guestSource.label!==String(d.guestSource.total??'')?' · '+d.guestSource.label:''}</p>}
      {tab==='road'&&roadExtras.length>0&&<div role="region" aria-label="Convives supplémentaires" className="pc-road-extras"><strong>Convives supplémentaires</strong><ul>{roadExtras.map(v=><li key={v.id}>{v.label} <strong>+{v.extra}</strong> <span>({v.total} au total)</span></li>)}</ul></div>}
      {tab==='road'&&administrator&&<DossierClientPhoto key={d.id+':client-photo'} dossierId={d.id}/>}
      {writeAllowed&&d.status==='draft'&&<small role="status">{lockInFlight.current?'Enregistrement et modification du verrou en cours…':autoSaving?'Enregistrement en cours…':pending?'Modifications pas encore enregistrées.':autoSaved?'Modifications enregistrées.':'Les modifications sont enregistrées en quittant un champ.'}</small>}
      {tab==='road'&&showVenue&&<DossierReceptionVenue key={d.id+':road-venue'} dossierId={d.id} place={d.values.place||''} selectable={administrator} autofill={administrator&&d.status==='draft'&&(!d.linkedEventId||!!(responsible&&d.planningSource&&!d.values.place))} onSelect={place=>mutate({type:'edit',fields:{place}},'Lieu de réception enregistré.')}/>}
      <form id="pc-roadbook-edit" onSubmit={save}><div className="pc-grid">{tab==='road'?<>{road.filter(f=>!f.id.startsWith('part')&&!timelineFieldIds.includes(f.id)&&f.id!=='notes'&&(f.id!=='place'||!showVenue)).map(roadField)}{roadTimeline()}{road.filter(f=>f.id==='notes').map(f=>field(f))}</>:serviceSections.map(stage=>{const extra=stage.title==='Welcomer · accueil'?culinaryAttendance.welcomeExtra:stage.title==='Cocktail'?culinaryAttendance.cocktailExtra:undefined;const total=stage.title==='Welcomer · accueil'?culinaryAttendance.welcomeTotal:culinaryAttendance.cocktailTotal;const fields=stage.ids.filter(id=>stage.title==='Bar de nuit'?id==='nightInterview'||nightAnswer==='Oui':stage.title==='Brunch'?id==='brunchInterview'||brunchAnswer==='Oui':true).flatMap(id=>mealFields.filter(f=>f.id===id&&(f.id!=='dessertByCouple'||administrator||menuValues.dessertByCouple==='Oui')));if(stage.title==='Régime alimentaire'&&(administrator||dietAnswer!=='Oui'))return null;return fields.length?<fieldset key={stage.title} className="pc-menu-stage"><legend>{stage.title}</legend>{!d.tasting&&extra!==undefined&&<p className="pc-note">Roadbook : {serviceExtraText(extra,total)}{extra>0&&(!d.brochure||d.brochure==='Traiteur')&&<small className="pc-option-price"> · {optionPrice(stage.title==='Welcomer · accueil'?'welcomeExtra':'cocktailExtra',backupFormula({...d,values:menuValues}),undefined,undefined,!!d.tasting,!!d.custom)}</small>}</p>}<div className="pc-grid">{fields.filter(f=>!['chouxFlavours','macaronFlavours','entremetsNotes','champenoiseFlavour'].includes(f.id)).map(f=>field(f))}</div></fieldset>:null})}
       {tab==='road'&&<><label className="pc-confirm-contract pc-wide"><input type="checkbox" checked={separate} disabled={actionBusy||!writeAllowed||d.status!=='draft'} onChange={e=>{setOverride(e.target.checked?d.id:'');if(!e.target.checked){const cleared=parts.filter(p=>(auto.current.draft[p.id]??d.values[p.id])&&!d.locks.includes(p.id));for(const p of cleared)set(p.id,'');queueRoadbook(cleared.map(p=>p.id));}}}/>Nombre de convives différent selon les temps forts</label>
       {separate&&<><small className="pc-wide">Au welcome et au cocktail, indique le nombre de convives en plus. Pour les autres temps forts, renseigne le total.{screen!=='client'&&' Le dimensionnement de l’équipe utilise le nombre global de convives du dossier.'}</small>{parts.map(f=>field(f))}</>}</>}</div>
       <div className="pc-actions">
        {writeAllowed&&d.status==='draft'&&<button className="pc-primary" disabled={busy||!pending}>Enregistrer les modifications</button>}
        {mayBackup(d,screen)&&<button type="button" disabled={actionBusy} onClick={()=>void saveBackup()}>Sauvegarder l’entretien</button>}
        {mayBackup(d,screen)&&!d.tasting&&!d.laboBirthday&&<button type="button" disabled={busy||pending} onClick={()=>void exportClientInterview()}>Exporter l’entretien en PDF pour le client</button>}
        {mayBackup(d,screen)&&!d.tasting&&!d.laboBirthday&&<ClientPdfShare key={d.id+':'+d.rev+':'+tab} disabled={busy} dirty={pending} prepare={prepareClientInterview} download={downloadBytes}/>}
        {tab==='culinary'&&(screen==='client'||d.editable)&&receptionMenuAvailable(d)&&<button type="button" disabled={busy||pending||autoSaving} onClick={()=>void exportReceptionMenu()}>Exporter vers un menu</button>}
        {tab==='culinary'&&mayBackup(d,screen)&&<button type="button" disabled={busy||pending} onClick={()=>void downloadBlankCulinary()}>Télécharger le modèle modifiable</button>}
        {mayBackup(d,screen)&&backupFailed&&pending&&<button type="button" disabled={busy} onClick={saveLocalBackup}>Télécharger le PDF local non enregistré</button>}
       </div>
       {mayBackup(d,screen)&&!d.tasting&&!d.laboBirthday&&pending&&<small>Enregistre les modifications avant d’exporter le récapitulatif client.</small>}
       {mayBackup(d,screen)&&<p className="pc-note">{backupFailed&&pending?'Les saisies sont encore à l’écran. Télécharge la copie locale avant de recharger ou de quitter le dossier.':'Enregistre les modifications en cours, puis télécharge un PDF de secours confidentiel.'}</p>}
      </form>
      {proposal&&screen==='client'&&<form className="pc-proposal" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void mutate({type:'propose',field:proposal,value:f.get('value')},'Proposition enregistrée pour Le Cercle.')}}><label>Proposition : {label(proposal)}<input name="value" required maxLength={230} defaultValue={d.values[proposal]||''}/></label><button className="pc-primary" disabled={busy}>Envoyer la proposition</button></form>}
     </Card>}
     {tab==='culinary'&&administrator&&!d.laboBirthday&&dietAnswer==='Oui'&&<Card title="Régime alimentaire">
      <div className="pc-grid">{mealFields.filter(f=>['allergyGuestCount','veganCheese','veganCheeseCount','diet'].includes(f.id)).map(f=>field(f))}</div>
      <GuestFoodEditor key={d.id} value={d.guestFood??[]} values={d.values} onDirty={setFoodDirty} disabled={busy||pending} onSave={(rows,dietCounts)=>mutate({type:'save-guest-food',rows,dietCounts},'Informations alimentaires enregistrées.')}/>
     </Card>}
     {tab==='culinary'&&administrator&&!d.laboBirthday&&!d.tasting&&<Card title="Options payantes à vérifier en facturation">
      <p>Récapitulatif interne des choix enregistrés. Compare ces lignes au devis signé et à la facture : rien n’est facturé automatiquement.</p>
      {(()=>{const options=selectedBillingOptions(d);return options.length?<ul>{options.map(row=><li key={row.section+':'+row.label}><strong>{row.section}</strong> · {row.label} <small className="pc-option-price">· {row.price}</small></li>)}</ul>:<p>Aucune option payante sélectionnée.</p>})()}
     </Card>}
     {tab==='road'&&screen!=='client'&&<Card title="Note de service interne">
      <p>Pour les équipes du Cercle uniquement. Cette note n’est pas visible par les mariés.</p>
      {administrator?<form onSubmit={e=>{e.preventDefault();if(serviceDirty)void mutate({type:'save-service-note',note:serviceValue},'Note de service enregistrée.').then(ok=>{if(ok)setServiceDraft(null)})}}>
       <label className="pc-field full" htmlFor="pc-service-note">Consignes à l’équipe</label>
       <textarea id="pc-service-note" rows={5} maxLength={2000} value={serviceValue} disabled={busy} onChange={e=>setServiceDraft({id:d.id,value:e.target.value})}/>
       <button className="pc-primary" type="submit" disabled={busy||!serviceDirty}>Enregistrer la note interne</button>
      </form>:<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{d.serviceNote||'Aucune note de service.'}</p>}
     </Card>}
     {tab==='links'&&administrator&&<Card title="Accès privés">
      <p>Un lien par personne, pour ce seul dossier. Transmets chaque lien séparément. Renouveler un lien coupe l’accès précédent ; aucun mail ne part de cet écran.</p>
      {(['a','b'] as const).map((slot,i)=>!!d.names[i]&&<div className="pc-linkrow" key={slot}><div><strong>{d.names[i]}</strong><small>{d.access?.[slot]?'Lien valable jusqu’au '+df(d.access[slot]!):'Aucun lien actif'}</small></div>
       <button disabled={busy||!d.names[i]} onClick={()=>{if(!d.access?.[slot]||confirm('Le lien précédent sera désactivé. Continuer ?'))void mutate({type:'issue',slot},'Lien prêt. Copie-le avant de quitter cet écran.')}}>{d.access?.[slot]?'Renouveler':'Créer le lien'}</button>
       {d.access?.[slot]&&<button disabled={busy} onClick={()=>{if(confirm('Révoquer ce lien ?'))void mutate({type:'revoke',slot},'Accès révoqué.')}}>Révoquer</button>}</div>)}
      {invite&&<div className="pc-invite"><label>Lien privé<input readOnly value={invite} onClick={e=>e.currentTarget.select()}/></label><button type="button" onClick={()=>void navigator.clipboard.writeText(invite).then(()=>setNote('Lien copié.'),()=>setNote('Sélectionne le lien et copie-le.'))}>Copier</button></div>}
     </Card>}
     {tab==='road'&&administrator&&!d.tasting&&!d.laboBirthday&&d.status!=='archived'&&!/^atelier(?:$|[ ·:\-])/i.test(d.planningSource?.title||d.title||d.occasion||'')&&<DossierAppointmentsEditor key={d.id} dossierId={d.id} onChange={()=>setAppointmentsRefresh(n=>n+1)}/>}
     {tab==='venue'&&(responsible||data.leader)&&!d.tasting&&!d.laboBirthday&&<Card title="Lieu de réception"><DossierReceptionVenue key={d.id} dossierId={d.id} place={d.values.place||''} selectable={administrator} autofill={administrator&&d.status==='draft'&&(!d.linkedEventId||!!(responsible&&d.planningSource&&!d.values.place))} onSelect={place=>mutate({type:'edit',fields:{place}},'Lieu de réception enregistré.')}/></Card>}
     {tab==='payments'&&responsible&&!d.tasting&&!d.laboBirthday&&d.status!=='archived'&&<DossierPayments key={d.id} dossierId={d.id} onChange={()=>setPaymentRefresh(n=>n+1)}/>}
     {tab==='contract'&&responsible&&!d.tasting&&!d.laboBirthday&&<Card title="Contrat de prestation à signer">
      <p>Recopie les éléments du devis approuvé. Le montant n’est pas calculé à partir des cases cochées. Joins le devis et les CGV référencés lors de l’envoi : le PDF ne part pas automatiquement et ne signe rien.</p>
      {!!d.contracts?.length&&<div className="pc-list">{[...d.contracts].reverse().map(c=><p key={c.id}><a href={'/api/traiteur?contrat='+c.id}>Télécharger la version {c.serial}</a> · {when(c.createdAt)}</p>)}</div>}
      <form key={d.id} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const details={...Object.fromEntries(f),confirmed:f.get('confirmed')=== 'on'};void mutate({type:'contract',details},'PDF contractuel généré. Il reste à faire signer.')}}>
       <div className="pc-grid">{contractFields.map(f=><label key={f.key} className={'pc-field '+(f.kind==='long'?'full':'')}>{f.label}
        {f.kind==='long'?<textarea name={f.key} rows={3} maxLength={1500} required/>:<input name={f.key} type={f.kind||'text'} maxLength={280} required defaultValue={f.key==='clients'?d.names.filter(Boolean).join(' et '):undefined}/>}</label>)}</div>
       <label className="pc-confirm-contract"><input type="checkbox" name="confirmed" required/> Je confirme avoir repris les données du devis approuvé et des CGV applicables.</label>
       <button className="pc-primary" disabled={busy}>Générer le PDF à signer</button>
      </form>
     </Card>}
     {tab==='review'&&d.laboBirthday&&<Card title="Atelier anniversaire au Labo"><p>Cette fiche importée sert de référence. Programmer et gérer l’atelier sur son horaire réel dans l’espace Équipe, rubrique Ateliers.</p>{screen!=='client'&&<a href="/">Ouvrir l’espace Équipe</a>}</Card>}
     {tab==='review'&&d.tasting&&<Card title="Dégustation offerte">
      <p>Cette dégustation est offerte par Le Cercle aux futurs mariés. Aucun devis à signer ni accord client à demander.</p>
      {administrator&&d.status==='draft'&&<button disabled={busy||pending} onClick={()=>void mutate({type:'plan-tasting'},'Dégustation planifiée, sans signature ni accord client.')}>Planifier la dégustation</button>}
     </Card>}
     {tab==='review'&&!d.tasting&&!d.laboBirthday&&<Card title={screen==='client'&&d.stage==='ready'?'Dossier finalisé':'Validation du roadbook'}>
      {screen==='client'?<ClientRecap names={d.names} values={d.values} tasting={!!d.tasting} wedding={!d.occasion||d.occasion==='Mariage'} starter={showStarterTime} referenceTotal={d.guestSource?.total}/>:<details><summary>Déroulé et choix à valider</summary><dl>{[...road.filter(f=>!f.id.endsWith('End')),...culinary].filter(f=>isBookStage(f.id)?bookHours(d.values,f.id):f.id==='chouxFlavours'?chouxText(d.values):d.values[f.id]).map(f=><div key={f.id}><dt><strong>{f.label}</strong></dt><dd style={{whiteSpace:'pre-line'}}>{isBookStage(f.id)?bookHours(d.values,f.id,true):d.values[f.id]}</dd></div>)}</dl></details>}
      {d.approvedAt&&<p className="pc-note">Accord de {d.approvedBy} le {when(d.approvedAt)}.</p>}
      {d.stage==='signed'&&!d.approvedAt&&(screen==='client'?<button className="pc-primary" disabled={busy||pending} onClick={()=>{if(confirm('Valider le déroulé et les choix culinaires de cette version ?'))void mutate({type:'approve'},'Votre accord est enregistré. Le Cercle finalise votre dossier.')}}>Je valide le roadbook et les choix culinaires</button>:<p>Accord client requis avant le GO.</p>)}
      {administrator&&d.canGo&&d.stage==='ready'&&<button disabled={busy} onClick={()=>{if(confirm('Suspendre la préparation et prévenir la cuisine ? Un nouvel accord client sera nécessaire.'))void mutate({type:'reopen'},'Cuisine alertée. Dossier en révision.')}}>Rouvrir et alerter la cuisine</button>}
      {administrator&&<details><summary>Adapter les ratios de personnel</summary><form key={d.id+d.rev} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void mutate({type:'ratios',ratios:Object.fromEntries(Array.from(f,([k,v])=>[k,Number(v)]))},'Besoins de personnel actualisés.')}}>
       <p>Indique le nombre de convives par personne en cuisine et en service. Les deux autres champs sont des nombres de postes fixes. Zéro désactive le poste. Les inscriptions sont conservées.</p>
       <div className="pc-grid">{(['kitchen','service','hosts','drivers'] as const).map((k,i)=><label key={k}>{['Convives par chef','Convives par serveur','Maîtres d’hôtel','Chauffeurs'][i]}<input type="number" min="0" max="2000" required name={k} defaultValue={d.ratios?.[k]??(d.values.formula==='Plateaux repas'?[0,0,0,1]:!d.brochure||d.brochure==='Traiteur'?[50,25,1,0]:[40,['Atelier team building','Concours culinaire'].includes(d.values.formula)?0:25,0,0])[i]}/></label>)}</div>
       <button disabled={busy||prodDirty}>Appliquer les ratios</button><button type="button" disabled={busy||prodDirty} onClick={()=>void mutate({type:'ratios',ratios:null})}>Revenir à la plaquette</button></form></details>}
      <p>{screen==='client'?(d.stage==='ready'?'Votre dossier est finalisé.':d.stage==='signed'?'Votre dossier est en préparation.':'Votre dossier est en cours de signature.'):d.stage==='ready'?'Ordonnancement validé le '+when(d.goAt!)+'.':d.stage==='signed'?'Contrat signé : les missions sont ouvertes sans horaire. Les heures seront enregistrées au pointage. La production n’est pas encore lancée.':'En cours de signature : événement visible pour information, sans déclenchement d’équipe ni de production.'}</p>
      {administrator&&d.stage==='signature'&&<div className="pc-actions"><button type="button" className="pc-primary" disabled={busy||pending} onClick={()=>{if(confirm('Confirmer que le contrat est déjà signé ? Cela ouvre la constitution de l’équipe, sans lancer la production.'))void mutate({type:'record-signature',confirmed:true},'Signature enregistrée. Missions ouvertes sans horaire.')}}>Marquer comme signé</button>
       <button disabled={busy} onClick={()=>{if(confirm('Archiver le dossier, retirer l’option et couper les liens ?'))void mutate({type:'archive'},'Dossier archivé.')}}>Archiver le brouillon</button></div>}
      {administrator&&d.stage==='signed'&&<>
       {(()=>{const values=d.values;const entered=Number(values.adults||0)+Number(values.children||0)+Number(values.providers||0);const t=d.staffingNeeds??staffingTargets(entered||d.guestSource?.total);return <p className="pc-note"><strong>Équipe à prévoir : </strong>{t.chefs} en cuisine · {t.serveurs??'à préciser'} en service · {t.maitreHotel} maître(s) d’hôtel · {t.chauffeurs??0} chauffeur(s)</p>})()}
       {!!d.staffingAlerts?.length&&<div className="pc-alert"><strong>Besoins d’équipe à arbitrer</strong><ul>{d.staffingAlerts.map(x=><li key={x.date+'-'+x.role}>{df(x.date)} · {x.role} : {x.remaining} places préservées pour {x.needed} nécessaires (missions manuelles ou inscriptions existantes).</li>)}</ul></div>}
       {d.planToReview&&<p className="pc-alert">Le dossier a changé. Vérifie les lignes et enregistre à nouveau le plan.</p>}
       <h3>Quantités selon la plaquette</h3>
       {calc&&<div className="pc-note">
        {calc.cocktailAdults!==undefined&&pieces.some(p=>p.field==='bites')&&<p>Cocktail : {calc.cocktailAdults} par pièce, {calc.cocktailAdults*2} pour chaque pièce doublée.</p>}
        {calc.standardMeals!==undefined&&d.values.main&&<p>Repas : {calc.standardMeals} portions standard au total, après retrait de {calc.specialMeals} repas de remplacement.</p>}
        {!!calc.fountains.length&&<ul>{calc.fountains.map(f=><li key={f.field+':'+f.label}>{f.stage==='welcome'?'Welcome':'Cocktail'} · {f.label} : {fountainText(f.quantity)}</li>)}</ul>}
        {!!calc.warnings.length&&<ul>{calc.warnings.map(w=><li key={w}>{w}</li>)}</ul>}
       </div>}
       <h3>Lignes prévues au Labo</h3>
       {!!pieces.length&&<details open={!!uncovered.length}><summary>Couverture du menu · {pieces.length-uncovered.length}/{pieces.length} pièces vérifiées dans le plan</summary>
        <ul>{pieces.map(piece=>{
         const autoHint=hints.get(piece.id);
         const saved=savedPlan.find(line=>line.pieceId===piece.id&&line.recipe&&line.catalogVersion);
         const suggestion=activeFiche(suggestedFiche(piece,data?.pieceRecipes));
         const ficheId=saved?.recipe??suggestion?.id;
         return <li key={piece.id}><strong>{piece.label}{piece.doubled?' · quantité à doubler':''}</strong> · {piece.section}{autoHint&&<> · Repère plaquette : {autoHint.quantity} {autoHint.unit}</>} · {saved?(saved.purchased?'Fiche liée · achat':'Fiche liée au plan'):suggestion?'Fiche suggérée, à confirmer':'Correspondance à renseigner'}
          {ficheId&&<> · <a target="_blank" rel="noreferrer" href={'/fiches-equipe?id='+ficheId+'&version='+(saved?.catalogVersion??catalog.version)}>Ouvrir la fiche</a></>}
         </li>;
        })}</ul>
       </details>}
       {responsible&&!!pieces.length&&<details><summary>Enregistrer une correspondance pour les prochains dossiers</summary>
        <form className="pc-grid" key={d.id} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void mutate({type:'link-piece-recipe',label:f.get('piece'),recipe:f.get('recipe'),catalogVersion:catalog.version},'Correspondance enregistrée pour les prochains dossiers.')}}>
         <label>Pièce vendue<select required name="piece"><option value="">Choisir…</option>{[...new Set(pieces.map(p=>p.label))].map(label=><option key={label}>{label}</option>)}</select></label>
         <label>Fiche technique<select required name="recipe"><option value="">Choisir…</option>{catalog.items.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
         <button disabled={busy||pending||prodDirty||!catalog.version}>Enregistrer la correspondance</button>
        </form>
       </details>}
       <p>Associe chaque pièce à sa fiche. Les quantités calculées sont proposées pour les nouvelles lignes ; les quantités déjà enregistrées ne sont pas remplacées. Indique une préparation par ligne dans les champs libres du menu. La validation envoie le plan au Labo.</p>
       <form key={d.id+'-production-'+d.rev+'-'+catalog.version} onChange={()=>setProdDirty(true)} onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const lines=Array.from({length:planRows},(_,i)=>({pieceId:String(f.get('piece'+i)||''),purchased:f.get('purchase'+i)==='on',recipe:String(f.get('recipe'+i)||''),catalogVersion:catalog.version,label:String(f.get('label'+i)||'').trim(),unit:String(f.get('unit'+i)||'').trim(),quantity:Number(f.get('qty'+i)||0),plannedDate:String(f.get('date'+i)||'')})).filter(r=>r.purchased||r.recipe||r.label||r.unit||r.quantity||r.plannedDate);if(await mutate({type:'save-production-plan',lines},'Lignes prévues enregistrées, pas encore envoyées au Labo.'))setProdDirty(false);}}>
        {Array.from({length:planRows},(_,i)=><div className="pc-grid pc-prod-row" key={i}>{plan[i]?.pieceId&&currentPieceIds.has(plan[i].pieceId!)&&<input type="hidden" name={'piece'+i} value={plan[i].pieceId}/>}{plan[i]?.pieceId&&!currentPieceIds.has(plan[i].pieceId!)&&<p className="pc-alert pc-wide">Ce choix a été retiré du menu. Efface la ligne si cette préparation est annulée.</p>}<label className="pc-wide">Fiche technique {i+1}<select name={'recipe'+i} defaultValue={plan[i]?.recipe||''}><option value="">Choisir la fiche…</option>{catalog.items.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select>{plan[i]?.recipe&&<a href={'/fiches-equipe?id='+plan[i]?.recipe+'&version='+catalog.version} target="_blank" rel="noreferrer">Vérifier la fiche</a>}</label><label>Produit {i+1}<input name={'label'+i} maxLength={160} defaultValue={plan[i]?.label}/></label><label>Quantité<input name={'qty'+i} type="number" min="0.001" max="99999" step="any" defaultValue={plan[i]?.quantity}/></label><label>Unité<input name={'unit'+i} maxLength={32} placeholder="pièces, kg…" defaultValue={plan[i]?.unit}/></label><label className="pc-confirm-contract pc-wide"><input type="checkbox" name={'purchase'+i} defaultChecked={plan[i]?.purchased}/>Produit acheté prêt à servir · garder la fiche, sans préparation au labo</label><label>Date de production (facultative)<input name={'date'+i} type="date" defaultValue={plan[i]?.plannedDate}/></label></div>)}
        <div className="pc-actions"><button type="button" disabled={planRows>=80} onClick={()=>setProdRows(n=>Math.max(n,plan.length+1)+1)}>Ajouter une ligne</button><button type="submit" disabled={busy}>Enregistrer les lignes prévues</button></div>
       </form>
       <button type="button" className="pc-primary" disabled={d.planToReview||!d.canGo||!d.approvedAt||busy||pending||prodDirty||!!uncovered.length||d.proposals.some(p=>p.status==='open')} onClick={()=>{const has=!!d.productionPlan?.some(line=>!line.purchased);if(confirm(has?'Valider l’ordonnancement et transmettre les lignes enregistrées au Labo ?':'Confirmer que cette prestation n’a pas de production au Labo et valider l’ordonnancement ?'))void mutate({type:'go',noProduction:!has},'Ordonnancement OK. Le planning et la production sont à jour.')}}>Valider l’ordonnancement</button>
      </>}
      {d.status==='confirmed'&&<div className="pc-actions"><button onClick={()=>window.print()}>Imprimer / enregistrer en PDF</button>
       </div>}
      {!!d.proposals.length&&<><h3>Propositions</h3><div className="pc-history">{d.proposals.map(p=><article key={p.id}><div><strong>{label(p.field)}</strong><p>{p.value} · {p.status==='open'?'en attente':p.status==='accepted'?'acceptée':'refusée'}</p></div>
       {administrator&&p.status==='open'&&d.status==='draft'&&<div className="pc-actions"><button disabled={busy} onClick={()=>void mutate({type:'resolve',proposal:p.id,accept:true})}>Accepter</button><button disabled={busy} onClick={()=>void mutate({type:'resolve',proposal:p.id,accept:false})}>Refuser</button></div>}</article>)}</div></>}
      {administrator&&!!d.events.length&&<><h3>Historique</h3><ol className="pc-history">{d.events.map(h=><li key={h.id}><strong>{h.text}</strong><small>{h.by} · {when(h.at)}</small></li>)}</ol></>}
     </Card>}
    </>}
   </section></div>}
  </div>
  {d?.status==='confirmed'&&<div className="pc-print"><h1>Le Cercle Project</h1><p>{d.names.filter(Boolean).join(' et ')} · {df(d.values.date)} · {d.tasting?'Dégustation offerte':screen==='client'?'Dossier finalisé':d.goAt?'Validé le '+when(d.goAt):'Dossier finalisé'}</p>
    {[['Roadbook',road],['Expérience culinaire',culinary]].map(([title,fields])=><section key={String(title)}><h2>{String(title)}</h2><dl>{(fields as Field[]).filter(f=>d.values[f.id]).map(f=><div key={f.id}><dt>{f.label}</dt><dd>{d.values[f.id]}</dd></div>)}</dl></section>)}</div>}
 </main>
}
