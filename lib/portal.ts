import {transition,eventDates,type State,type Event} from './model';
import {allFields,formulas} from './portal-fields';
import {createContract,type Contract} from './contrat.ts';
export type Actor={key:string;label:string;admin:boolean;staff:boolean;caseId?:string;slot?:'a'|'b'};
type Key={digest:string;expires:string};
type Entry={id:string;at:string;by:string;text:string};
type Suggestion={id:string;at:string;by:string;field:string;value:string;status:'open'|'accepted'|'rejected'};
export type Dossier={id:string;rev:number;names:[string,string];values:Record<string,string>;locks:string[];status:'draft'|'confirmed'|'archived';linkedEventId?:string;eventId?:string;goAt?:string;keys:Partial<Record<'a'|'b',Key>>;events:Entry[];proposals:Suggestion[];accord:Partial<Record<'a'|'b',string>>;contracts?:Contract[];planningSource?:{title:string;dates:string[];reference:string;formula?:string;guests?:number;guestLabel?:string;hours?:string}};
export type PortalState=State&{catering?:Dossier[];portalOptions?:State['portalOptions']};

export class PortalError extends Error{constructor(message:string,public status=400){super(message)}}
function requirePortal(v:unknown,msg:string,status=400):asserts v{if(!v)throw new PortalError(msg,status)}
const now=()=>new Date().toISOString();
const safeText=(x:unknown,max:number)=>{requirePortal(typeof x==='string'&&x.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x),'Texte invalide.');return x.trim()};
const safeDate=(x:string)=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x&&x>='2020-01-01'&&x<='2100-12-31';
const fieldMap=new Map(allFields.map(x=>[x.id,x]));
const count=(v:Record<string,string>)=>Number(v.adults||0)+Number(v.children||0)+Number(v.providers||0);
const names=(d:Dossier)=>d.names.join(' et ');
const name=(d:Dossier)=>d.planningSource?.title||'Mariage de '+names(d);
const pending=(d:Dossier)=>d.proposals.some(p=>p.status==='open');
function fieldValue(key:string,val:unknown){
 const f=fieldMap.get(key);requirePortal(f,'Champ inconnu.');
 const v=safeText(val,f.kind==='long'||f.kind==='checklist'?1400:230);
 if(f.kind==='date'&&(v||f.required))requirePortal(safeDate(v),'La date est invalide.');
 if(f.kind==='time'&&v)requirePortal(/^([01]\d|2[0-3]):[0-5]\d$/.test(v),'Horaire invalide.');
 if(f.kind==='number'&&v)requirePortal(/^\d{1,4}$/.test(v)&&Number(v)<=2000,'Effectif invalide.');
 if(f.kind==='menu')requirePortal(formulas.includes(v),'Formule inconnue.');
 if(f.required)requirePortal(v,'Ce champ est obligatoire.');
 return v;
}
const add=(d:Dossier,a:Actor,text:string,at=now())=>{d.events.unshift({id:crypto.randomUUID(),at,by:a.label,text});d.events=d.events.slice(0,250)};
function update(d:Dossier,key:string,val:string,a:Actor){if(d.values[key]===val)return;requirePortal(!d.linkedEventId||!['date','place'].includes(key)||(key==='place'&&a.admin&&d.planningSource&&!d.values.place),'Pour une prestation liée, le lieu et la date restent ceux du planning.',409);d.values[key]=val;add(d,a,'Champ modifié : '+fieldMap.get(key)!.label)}
export function accessOptions(s:PortalState){
 return (s.catering??[]).filter(d=>d.status==='draft').flatMap(d=>{
  const e=d.linkedEventId?s.events.find(x=>x.id===d.linkedEventId):undefined;
  return (e?eventDates(e):[d.values.date]).map(date=>({id:d.id,date,name:e?.name||name(d),eventId:e?.id}));
 });
}
export function publicTeamState(s:PortalState){const {catering:_,portalOptions:__,seedArchive:___,...state}=s as PortalState&{seedArchive?:unknown};return {...state,portalOptions:accessOptions(s)}}
export function view(s:PortalState,a:Actor){
 const ds=(s.catering??[]).filter(d=>a.admin||a.caseId===d.id||(a.staff&&d.status==='confirmed'));
 return {teamEvents:a.admin?s.events.filter(e=>e.date>=now().slice(0,10)&&!(s.catering??[]).some(d=>d.status!=='archived'&&(d.linkedEventId===e.id||d.eventId===e.id))).map(({id,name,date,place})=>({id,name,date,place})):undefined,mode:a.admin?'admin':a.staff?'team':'client',actor:a.label,slot:a.slot,dossiers:ds.map(d=>{
   const {keys,events,proposals,contracts,planningSource,...rest}=d;
   return {...rest,planningSource:a.staff?planningSource:undefined,contracts:a.admin?contracts?.map(({id,serial,createdAt})=>({id,serial,createdAt})):undefined,events:a.admin?events:[],proposals:a.admin?proposals:proposals.filter(p=>a.slot&&p.by===a.key),access:a.admin?{a:keys.a?.expires,b:keys.b?.expires}:undefined};
 })};
}
export function actorFromDigest(s:PortalState,digest:string,at=now()):Actor|undefined{
 for(const d of s.catering??[]){if(d.status==='archived')continue;for(const slot of ['a','b'] as const){
  const k=d.keys[slot];if(k&&k.digest===digest&&k.expires>at)return {key:d.id+':'+slot,label:d.names[slot==='a'?0:1],admin:false,staff:false,caseId:d.id,slot};
 }}
}
export async function digestKey(key:string){
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
 return Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
}
export function randomKey(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')}
export function applyPortal(input:PortalState, action:any, actor:Actor, issued?:Key){
 let s=structuredClone(input);
 const ds=s.catering??(s.catering=[]);
 if(action.type==='adopt-planning'){
  requirePortal(actor.admin,'Accès administrateur requis.',403);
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
  requirePortal(actor.admin,'Accès administrateur requis.',403);
  requirePortal(ds.filter(x=>x.status!=='archived').length<200,'Limite de dossiers actifs atteinte.');
  const a=safeText(action.a,80),b=safeText(action.b,80);
  requirePortal(a&&b,'Renseigner les deux prénoms.');
  const linked=action.eventId? s.events.find(e=>e.id===action.eventId):undefined;
  requirePortal(!action.eventId||linked,'Prestation introuvable.',404);
  requirePortal(!linked||!ds.some(x=>x.status!=='archived'&&(x.linkedEventId===linked.id||x.eventId===linked.id)),'Un dossier est déjà associé à cette prestation.',409);
  const date=fieldValue('date',linked?.date??action.date),place=fieldValue('place',linked?.place??action.place);
  requirePortal(!ds.some(x=>x.status!=='archived'&&x.values.date===date&&x.names[0]===a&&x.names[1]===b),'Ce dossier existe déjà.',409);
  const d:Dossier={id:crypto.randomUUID(),rev:1,names:[a,b],locks:['date','place','formula'],values:{date,place,formula:'À définir'},status:'draft',linkedEventId:linked?.id,keys:{},events:[],proposals:[],accord:{}};
  add(d,actor,linked?'Dossier lié à une prestation existante':'Dossier créé ; option au planning');ds.push(d);return {state:s,id:d.id};
 }
 const d=ds.find(x=>x.id===action.id);
 requirePortal(d&&(actor.admin||actor.caseId===d.id)&&d.status!=='archived','Dossier introuvable.',404);
 requirePortal(action.rev===d.rev,'Le dossier a changé. Recharge les données avant d’enregistrer.',409);
 if(action.type==='issue'||action.type==='revoke'){
  requirePortal(actor.admin,'Accès administrateur requis.',403);
  requirePortal(action.slot==='a'||action.slot==='b','Accès invalide.');
  const slot=action.slot as 'a'|'b';
  if(action.type==='issue'){requirePortal(d.names[slot==='a'?0:1],'Renseigner le prénom du destinataire avant de créer le lien.');requirePortal(issued,'Impossible de préparer le lien.');d.keys[slot]=issued;}
  else delete d.keys[slot];
  add(d,actor,(action.type==='issue'?'Lien créé ou renouvelé : ':'Lien révoqué : ')+d.names[slot==='a'?0:1]);
 }else if(action.type==='contract'){
  requirePortal(actor.admin,'Accès administrateur requis.',403);
  requirePortal(d.status==='confirmed','Valider le roadbook avant de générer un contrat.',409);
  const old=d.contracts??(d.contracts=[]);
  requirePortal(old.length<12,'Trop de versions de contrat pour ce dossier.');
  try{const c=createContract(d.values,action.details,actor.label,old.length+1);old.push(c);add(d,actor,'PDF contractuel préparé · version '+c.serial);}
  catch(e){throw new PortalError(e instanceof Error?e.message:'Contrat incomplet.',400);}
 }else if(action.type==='accord'){
  requirePortal(actor.slot&&d.status==='confirmed','Accord indisponible.',403);
  if(!d.accord[actor.slot]){d.accord[actor.slot]=now();add(d,actor,'Accord de lecture, sans signature contractuelle');}
 }else{
  requirePortal(d.status==='draft','La version validée est figée.',409);
  if(action.type==='set-planning-names'){
   requirePortal(actor.admin&&d.planningSource,'Action réservée au responsable Traiteur.',403);
   requirePortal(!d.keys.a&&!d.keys.b,'Révoquer les liens avant de modifier les destinataires.',409);
   const a=safeText(action.a,80),b=safeText(action.b,80);requirePortal(a&&b,'Renseigner les deux prénoms.');
   d.names=[a,b];add(d,actor,'Prénoms du dossier renseignés');
  }else if(action.type==='edit'){
   requirePortal(action.fields&&typeof action.fields==='object'&&!Array.isArray(action.fields),'Modifications invalides.');
   const list=Object.entries(action.fields);requirePortal(list.length<=allFields.length,'Modifications invalides.');
   for(const [k,v] of list){requirePortal(actor.admin||!d.locks.includes(k),'Ce champ est verrouillé.',403);update(d,k,fieldValue(k,v),actor);}
  }else if(action.type==='lock'){
   requirePortal(actor.admin,'Accès administrateur requis.',403);requirePortal(fieldMap.has(action.field),'Champ inconnu.');requirePortal(!d.linkedEventId||!['date','place'].includes(action.field),'Champ fixé par le planning.',409);
   if(d.locks.includes(action.field)){d.locks=d.locks.filter(k=>k!==action.field);add(d,actor,'Champ déverrouillé : '+fieldMap.get(action.field)!.label)}
   else {d.locks.push(action.field);add(d,actor,'Champ verrouillé : '+fieldMap.get(action.field)!.label)}
  }else if(action.type==='propose'){
   requirePortal(!actor.staff&&actor.caseId===d.id&&d.locks.includes(action.field)&&(!d.linkedEventId||!['date','place'].includes(action.field)),'Proposition indisponible.',403);
   requirePortal(d.proposals.filter(p=>p.status==='open').length<50&&d.proposals.length<200,'Trop de propositions sur ce dossier.');
   const val=fieldValue(action.field,action.value);
   requirePortal(val!==d.values[action.field],'La valeur est déjà renseignée.');
   d.proposals.push({id:crypto.randomUUID(),at:now(),by:actor.key,field:action.field,value:val,status:'open'});
   add(d,actor,'Proposition : '+fieldMap.get(action.field)!.label);
  }else if(action.type==='resolve'){
   requirePortal(actor.admin,'Accès administrateur requis.',403);
   const p=d.proposals.find(p=>p.id===action.proposal&&p.status==='open');requirePortal(p,'Proposition introuvable.');
   requirePortal(typeof action.accept==='boolean','Décision invalide.');
   if(action.accept)update(d,p.field,fieldValue(p.field,p.value),actor);
   p.status=action.accept?'accepted':'rejected';add(d,actor,'Proposition '+(action.accept?'acceptée':'refusée')+' : '+fieldMap.get(p.field)!.label);
  }else if(action.type==='archive'){
   requirePortal(actor.admin,'Accès administrateur requis.',403);d.keys={};d.status='archived';add(d,actor,'Dossier archivé, option retirée');
  }else if(action.type==='go'){
   requirePortal(actor.admin,'Accès administrateur requis.',403);requirePortal(!pending(d),'Arbitrer les propositions avant de valider.');
   const v=d.values;requirePortal(count(v)>0&&v.welcome&&v.dinner,'Indiquer les effectifs et les horaires d’accueil et de dîner avant le GO.');
   // Reuse the live conflict guard, including the staff Labo buffer, without an extra write.
   const linked=d.linkedEventId?s.events.find(e=>e.id===d.linkedEventId):undefined;
   requirePortal(!d.linkedEventId||linked,'La prestation liée n’existe plus.',409);
   requirePortal(v.place,'Indiquer le lieu de réception avant le GO.');
   if(linked){requirePortal(linked.date===v.date&&(linked.place.trim()===v.place||(d.planningSource&&!linked.place.trim())),'La date ou le lieu de la prestation a changé dans le planning. Le dossier reste en brouillon.',409);if(!linked.place.trim())linked.place=v.place;linked.guests=count(v);}
   else{
    requirePortal(!s.events.some(e=>e.date===v.date&&e.place.trim().toLowerCase()===v.place.trim().toLowerCase()),'Une prestation existe déjà au même lieu et à la même date. Le dossier reste en option.',409);
    s=transition(s,{type:'event',name:name(d),date:v.date,place:v.place,guests:count(v),staffing:[]}) as PortalState;
   }
   const event=linked||s.events.at(-1)!;
   const stored=s.catering!.find(x=>x.id===d.id)!;
   const rb=s.roadbooks.find(b=>b.event===event.id)!;
   rb.clients=names(d);if(v.planner)rb.planner=v.planner;
   const assignFilled=(record:Record<string,string>,data:Record<string,string>)=>{for(const [k,value] of Object.entries(data))if(value)record[k]=value;};
   assignFilled(rb.comments,{vaisselle:v.tableware||'',nappages:v.linen||'',deco:v.decor||'',prestataire:v.external||'',planB:v.planB||'',
    camion:v.access||'',autres:[v.notes,v.council?'RDV Le Cercle : '+v.council:'', 'Adultes : '+(v.adults||'0')+' · enfants : '+(v.children||'0')+' · prestataires : '+(v.providers||'0')].filter(Boolean).join('\n')});
   const join=(...keys:string[])=>keys.map(k=>v[k]).filter(Boolean).join(' · ');
   assignFilled(rb.food,{welcomer:join('soft'),cocktail:join('bites','wine','station'),diner:join('formula','starter','main','sides','cheese'),gateau:join('dessert'),brunch:join('brunch'),aSavoir:join('diet','portions')});
   const clientTimeline=[['Mairie','mairie'],['Cérémonie','ceremony'],['Photos','photo'],['Accueil','welcome'],['Cocktail','cocktail'],['Animation','stationTime'],['Dîner','dinner'],['Dessert','cakeTime'],['Bal','dance'],['Bar de nuit','night'],['Brunch','brunchTime']]
    .filter(([,k])=>v[k]).map(([label,k])=>({label,time:v[k],note:''}));
   if(linked){
    for(const entry of clientTimeline){const old=rb.timeline.find(t=>t.label.toLowerCase()===entry.label.toLowerCase());if(old)old.time=entry.time;else rb.timeline.push(entry);}
   }else rb.timeline=clientTimeline;
   stored.status='confirmed';stored.eventId=event.id;stored.goAt=now();stored.rev++;add(stored,actor,'GO · prestation et roadbook ajoutés au planning');
   return {state:s,id:d.id};
  }else throw new PortalError('Action inconnue.');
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
