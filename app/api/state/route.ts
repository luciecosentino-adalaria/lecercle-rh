import {catalog} from '../../../lib/catalog-server';
import {env} from 'cloudflare:workers';
import {emptyProductionState,transition,normalizeState,serializeState} from '../../../lib/model';
import {currentUser,hasRole,canEditWorkshop,type AuthUser} from '../../../lib/auth';
import {eventPlanningStage,publicTeamState} from '../../../lib/portal';
import {activeDisplayNames} from '../../../lib/roster';

function ownerRoles(a:any,state:any):string[]|'any'{
  const t=a?.type;
  if(t==='ackKitchen')return ['Responsable','Chef leader','Chef','Cuisine'];
  if(t==='approval'||t==='geoSettings')return ['Responsable'];
  if(t==='expenseReimbursed'||t==='reimbursePerson'||t==='hourlyRate'||t==='validate')return ['Responsable','Paie'];
  if(t==='confirm')return ['Responsable','Logistique'];
  if(t==='event')return ['Responsable','Leader expérience'];
  if(t==='mission')return ['Responsable','Logistique'];
  if(t==='withdrawErroneousPrep'||t==='setLaboBirthdayAllDay')return ['Responsable'];
  if(t==='production')return ['Responsable'];
  if(t==='workshop')return ['Responsable',"Responsable d'atelier"];
  if(t==='cleaningCatalogUpdate')return ['Responsable',"Responsable d'atelier"];
  if(t==='workshopUpdate'||t==='workshopDelete')return ['Responsable',"Responsable d'atelier"];
  return 'any';
}

function workshopIdFor(a:any):string|null{
  if(a?.type==='workshopPhotos'||a?.type==='workshopPhotoRemove')return typeof a.workshop==='string'?a.workshop:null;
  if(a?.type==='workshopChecklistItem')return typeof a.id==='string'?a.id.split('#')[0]:null;
  return null;
}

function authorize(user:AuthUser,a:any,state:any):string|null{
  const wid=workshopIdFor(a);
  if(wid){
    const w=state.workshops.find((w:any)=>w.id===wid);
    if(w&&canEditWorkshop(user,w))return null;
    if(!w&&hasRole(user,'Responsable'))return null;
    return 'Vous ne pouvez modifier que vos propres ateliers.';
  }
  const eventId=a?.event||(a?.mission?state.missions.find((m:any)=>m.id===a.mission)?.event:undefined);
  const stage=eventId?eventPlanningStage(state,eventId):undefined;
  if(stage==='signature'&&['mission','join','confirm'].includes(a?.type))return 'Enregistrer la signature avant de constituer l’équipe.';
  if(a?.type==='produced'&&eventPlanningStage(state,state.production.find((p:any)=>p.id===a.id)?.event||'')==='signed')return 'Attendre la nouvelle validation du dossier.';
  if(stage&&stage!=='ready'&&a?.type==='production')return 'Valider l’ordonnancement avant de lancer une production.';
  if(a.type==='roadbook'&&stage)return 'Modifier le dossier partagé depuis l’espace expérience culinaire.';
  if(a.type==='production'&&stage)return 'Rouvrir le dossier partagé pour modifier le plan de production.';
  const need=ownerRoles(a,state);
  if(need==='any')return null;
  if(hasRole(user,...need))return null;
  return "Vous n'avez pas les droits pour cette action.";
}

function visible(state:Parameters<typeof publicTeamState>[0],user:AuthUser){
 const result=publicTeamState(state);
 if(!hasRole(user,'Responsable','Paie'))result.expenses=result.expenses.filter(x=>x.person===user.displayName);
 return result;
}
export async function GET(req:Request){
  try{
    const user=await currentUser(req);
    if(!user)return Response.json({error:'Connexion requise.'},{status:401});
    await env.DB.prepare('INSERT OR IGNORE INTO demo_state (id,revision,payload) VALUES (1,0,?)').bind(JSON.stringify(emptyProductionState())).run();
    const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number,payload:string}>();
    const original=row!.payload;
    const state=normalizeState(JSON.parse(original));
    const migrated=serializeState(state);
    let revision=row!.revision;
    if(migrated!==original){
      const result=await env.DB.prepare('UPDATE demo_state SET payload=?,revision=revision+1 WHERE id=1 AND revision=?').bind(migrated,revision).run();
      if(result.meta.changes)revision=revision+1;
    }
    return Response.json({revision,state:visible(state,user)},{headers:{'Cache-Control':'no-store'}});
  }catch{return Response.json({error:'La sauvegarde est temporairement indisponible.'},{status:503})}
}

export async function POST(req:Request){
  try{
    const origin=req.headers.get('origin');
    if(origin&&origin!==new URL(req.url).origin)return Response.json({error:'Origine invalide.'},{status:403});
    const user=await currentUser(req);
    if(!user)return Response.json({error:'Connexion requise.'},{status:401});
    const {revision,action}=await req.json() as {revision:number;action:any};
    const row=await env.DB.prepare('SELECT revision,payload FROM demo_state WHERE id=1').first<{revision:number,payload:string}>();
    if(!row||revision!==row.revision)return Response.json({error:'Le planning a changé. Rechargez les données puis réessayez.'},{status:409});
    const current=normalizeState(JSON.parse(row.payload));
    const denied=authorize(user,action,current);
    if(denied)return Response.json({error:denied},{status:403});
    let removedKeys:string[]=[];
    if(action?.type==='workshopPhotoRemove'){
      const w=current.workshops.find((w:any)=>w.id===action.workshop);
      const list=w?(action.which==='before'?w.photosBefore:w.photosAfter):null;
      if(list&&Number.isInteger(action.index)&&action.index>=0&&action.index<list.length)removedKeys=[list[action.index]];
    }else if(action?.type==='workshopDelete'){
      const w=current.workshops.find((w:any)=>w.id===action.id);
      if(w)removedKeys=[...w.photosBefore,...w.photosAfter];
    }
    if(action.type==='production'){
      const c=await catalog(),f=c.items.find(x=>x.id===action.recipe);
      if(!f||Number(action.catalogVersion)!==c.version)return Response.json({error:'Choisir une fiche technique actuelle.'},{status:400});
      action.label=f.title;action.catalogVersion=c.version;
    }
    action.by=user.displayName;
    let receipt='';
    if(action.type==='expense'){
      action.person=user.displayName;
      if(action.photo){
        if(typeof action.photo!=='string'||action.photo.length>800000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(action.photo))return Response.json({error:'Joindre une photo lisible du ticket.'},{status:400});
        receipt='tickets/'+crypto.randomUUID()+'.jpg';
        const bytes=Uint8Array.from(atob(action.photo.split(',')[1]),x=>x.charCodeAt(0));
        await env.MEDIA.put(receipt,bytes,{httpMetadata:{contentType:'image/jpeg'}});
        action.photo='/api/media?key='+encodeURIComponent(receipt);
      }
    }
    const roster=await activeDisplayNames();
    let state;
    try{state=transition(current,action,roster)}catch(e){if(receipt)await env.MEDIA.delete(receipt);throw e}
    const result=await env.DB.prepare('UPDATE demo_state SET payload=?,revision=revision+1 WHERE id=1 AND revision=?').bind(serializeState(state),revision).run();
    if(!result.meta.changes){if(receipt)await env.MEDIA.delete(receipt);return Response.json({error:'Modification simultanée : rechargez les données.'},{status:409})}
    if(removedKeys.length)await Promise.all(removedKeys.map(k=>env.MEDIA.delete(k).catch(()=>{})));
    return Response.json({state:visible(state,user),revision:revision+1},{headers:{'Cache-Control':'no-store'}});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Enregistrement impossible.'},{status:400})}
}
