import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
registerHooks({resolve(specifier,ctx,next){if(ctx.parentURL?.includes('/lib/')&&['./model','./portal-fields','./contrat'].includes(specifier))return next(specifier+'.ts',ctx);return next(specifier,ctx)}});
const {actorFromDigest,applyPortal,digestKey,publicTeamState,view,randomKey,planCateringAdoption}=await import('./portal.ts');
const {initialState,normalizeState,serializeState,laboEvents,staffingTargets,staffingProgress}=await import('./model.ts');
const admin={key:'owner',label:'Responsable',staff:true,admin:true};
const staff={key:'staff',label:'Traiteur',staff:true,admin:false};
test('liens uniques, compétences séparées, brouillon partagé, GO atomique avec le planning',async()=>{
 let s={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const create=(a,b,date,place)=>({type:'create',a,b,date,place});
 assert.throws(()=>applyPortal(s,create('Camille','Alex','2027-06-19','Domaine test'),staff),/administrateur/);
 const first=applyPortal(s,create('Camille','Alex','2027-06-19','Domaine test'),admin);s=first.state;
 const second=applyPortal(s,create('Jean','Lou','2027-06-20','Autre lieu'),admin);s=second.state;
 const a=first.id,b=second.id, rev=(id=a)=>s.catering.find(d=>d.id===id).rev;
 const act=(type,props={},actor=admin,id=a)=>{s=applyPortal(s,{id,rev:rev(id),type,...props},actor).state};
 const token=randomKey(),token2=randomKey();
 assert.match(token,/^[A-Za-z0-9_-]{22}$/);assert.equal(Buffer.from(token,'base64url').length,16);assert.notEqual(token,token2);
 const ha=await digestKey(token),hb=await digestKey(token2), expir='2031-01-01T10:00:00.000Z';
 s=applyPortal(s,{id:a,rev:rev(),type:'issue',slot:'a'},admin,{digest:ha,expires:expir}).state;
 s=applyPortal(s,{id:a,rev:rev(),type:'issue',slot:'b'},admin,{digest:hb,expires:expir}).state;
 const cam=actorFromDigest(s,ha,'2026-12-15T20:00:00.000Z'),alex=actorFromDigest(s,hb,'2026-12-15T20:00:00.000Z');
 assert(cam&&alex);assert.equal(cam.label,'Camille');assert.equal(alex.label,'Alex');assert(!actorFromDigest(s,ha,expir));
 assert.equal(view(s,cam).dossiers.length,1);assert.equal(view(s,staff).dossiers.length,0);
 assert.equal(JSON.stringify(publicTeamState(s)).includes(ha),false);assert.equal(JSON.stringify(view(s,admin)).includes(ha),false);
 assert.equal(publicTeamState(s).portalOptions.length,2);
 assert.throws(()=>act('edit',{fields:{place:'Non'}},cam),/verrouillé/);
 assert.throws(()=>act('edit',{fields:{adults:'2'}},cam,b),/introuvable/);
 assert.throws(()=>act('go',{},cam),/administrateur/);
 assert.throws(()=>applyPortal(s,{type:'edit',id:a,rev:0,fields:{adults:'2'}},cam),/a changé/);
 act('edit',{fields:{adults:'82',children:'8',providers:'3',welcome:'18:00',dinner:'20:15',main:'Filet de dorade',station:'Bar à œuf parfait'}},cam);
 assert.equal(view(s,alex).dossiers[0].values.adults,'82');
 act('propose',{field:'place',value:'Domaine corrigé'},alex);
 assert.throws(()=>act('go'),/Arbitrer/);
 const proposal=s.catering[0].proposals[0].id;act('resolve',{proposal,accept:true});
 act('revoke',{slot:'b'});assert(!actorFromDigest(s,hb,'2026-12-15T20:00:00.000Z'));
 s.workshops.push({atLabo:true,date:'2027-06-21'});
 assert.throws(()=>act('record-signature',{confirmed:true}),/Conflit Labo/);assert.equal(s.events.length,0);s.workshops=[];
 assert.throws(()=>act('go'),/signature/);
 act('record-signature',{confirmed:true});assert.equal(s.events.length,1);assert.equal(s.production.length,0);
 assert.equal(publicTeamState(s).portalStages[s.events[0].id],'signed');
 act('go',{noProduction:true});assert.equal(s.events.length,1);assert.equal(s.events[0].guests,93);assert.equal(s.events[0].place,'Domaine corrigé');assert.equal(s.roadbooks[0].food.diner,'À définir · Filet de dorade');
 assert.equal(s.roadbooks[0].timeline.find(x=>x.label==='Dîner').time,'20:15');assert.equal(s.missions.length,0);assert.equal(s.production.length,0);
 assert.equal(publicTeamState(s).portalOptions.length,1);assert.equal(view(s,staff).dossiers.length,1);assert.equal(view(s,staff).dossiers[0].events.length,0);
 assert.throws(()=>act('edit',{fields:{adults:'2'}},cam),/figée/);assert.throws(()=>act('go'),/figée/);
 act('accord',{},cam);assert(view(s,cam).dossiers[0].accord.a);
});
test('lier un dossier à une prestation conserve les missions et ne double pas le planning',()=>{
 const state=initialState();
 const ev=state.events[0], previous=state.roadbooks.find(b=>b.event===ev.id);
 previous.food.cocktail='Notes équipe en place';
 const created=applyPortal(state,{type:'create',a:'Lou',b:'Noa',eventId:ev.id},admin);
 let s=created.state;
 assert.equal(s.catering[0].linkedEventId,ev.id);
 assert.equal(publicTeamState(s).portalOptions.length,1);
 assert.equal(publicTeamState(s).portalOptions[0].eventId,ev.id);
 const act=(type,props={})=>{s=applyPortal(s,{id:created.id,rev:s.catering[0].rev,type,...props},admin).state};
 assert.throws(()=>act('edit',{fields:{date:'2027-01-03'}}),/fixé|planning/);
 act('edit',{fields:{adults:'40',welcome:'17:00',dinner:'20:00',main:'Dorade'}});
 act('record-signature',{confirmed:true});
 act('go',{noProduction:true});
 assert.equal(publicTeamState(s).portalOptions.length,0);
 assert.equal(s.events.length,state.events.length);assert.equal(s.missions.length,state.missions.length);
 assert.equal(s.roadbooks.find(b=>b.event===ev.id).food.cocktail,'Notes équipe en place');
 assert.equal(s.events.find(e=>e.id===ev.id).guests,40);
});
test('cartes cocktail de la brochure : sélection par formule, dotations et options',async()=>{
 const {cocktailFor,formulas}=await import('./portal-fields.ts');
 const expected={Osmose:[8,0,0],Symbiose:[8,2,0],Fusion:[8,2,2],Flora:[8],'Gaïa':[10],Eden:[12],'Brasero Starter':[8,0,0],'Brasero Premium':[8,2,0],'Brasero Haut de gamme':[8,2,2],'Bars à Food':[0,0,0]};
 for(const [name,counts] of Object.entries(expected)){
  const c=cocktailFor(name);assert.equal(c.mode,'catalog');
  assert.deepEqual(c.groups.map(g=>g.included),counts);
  assert(c.groups.every(g=>g.items.length>0&&new Set(g.items).size===g.items.length));
 }
 for(const name of ['Welcome Party','Brunch Banquet','Brunch Party','Brunch Banquet + Party','Plateau Grazing'])assert.equal(cocktailFor(name).mode,'none');
 assert.equal(cocktailFor('Infini').mode,'custom');assert.equal(cocktailFor('À définir').mode,'pick');
 for(const name of formulas)assert(cocktailFor(name).notice);
});

test('53 dossiers sont repris dans Traiteur comme options grises, sans dédoubler Équipe ni envoyer',()=>{
 const s=normalizeState({...initialState(),events:Array.from({length:53},(_,i)=>({id:'cal-'+i,catalogSource:'2028!B'+(i+1),name:i===0?'Mariage · Test & Exemple':'Prestations internes '+i,place:i===2?'':'Lieu '+i,date:'2028-07-26',dates:i===0?['2028-07-26','2028-07-27']:['2028-07-26'],formula:i===2?undefined:'Menu brut + option',lat:null,lng:null,budget:0,guests:i===2?0:42})),catering:[],checklists:[],workshops:[],missions:[],roadbooks:[]});
 assert.throws(()=>applyPortal(s,{type:'adopt-planning'},staff),/administrateur/);
 const first=applyPortal(s,{type:'create',a:'Test',b:'Exemple',date:'2028-07-26',place:'Lieu 0'},admin);
 const d0id=first.id;
 const adopted=applyPortal(first.state,{type:'adopt-planning'},admin).state;
 assert.equal(adopted.catering.length,53);assert.equal(adopted.catering[0].id,d0id);
 assert.deepEqual(adopted.events,s.events);assert.deepEqual(adopted.roadbooks,s.roadbooks);
 assert.equal(adopted.catering[0].planningSource.formula,'Menu brut + option');
 assert.equal(adopted.catering[0].status,'draft');assert.deepEqual(adopted.catering[0].keys,{});
 assert.equal(publicTeamState(adopted).portalOptions.length,54);assertEqualGrey(adopted);
 assert.equal(planCateringAdoption(adopted).length,0);
 assert.equal(laboEvents(adopted,'2028-07-25').length,53);
 assert.throws(()=>applyPortal(adopted,{type:'go',id:d0id,rev:adopted.catering[0].rev},admin),/signature/);
 const alreadySigned=applyPortal(adopted,{type:'record-import-signatures'},admin).state;
 assert.equal(alreadySigned.catering.filter(x=>x.signedAt&&x.staffingNeeds).length,53);
 assert.deepEqual(publicTeamState(alreadySigned).portalNeeds['cal-0'],{chefs:1,serveurs:2,maitreHotel:1});
 assert.deepEqual(publicTeamState(alreadySigned).portalNeeds['cal-2'],{chefs:1,serveurs:null,maitreHotel:1});
 assert.deepEqual(alreadySigned.production,adopted.production);assert.equal(publicTeamState(alreadySigned).portalOptions.length,0);
 assert.deepEqual(alreadySigned.events,adopted.events);
 assert.deepEqual(applyPortal(alreadySigned,{type:'record-import-signatures'},admin).state,alreadySigned);
 assert.equal(view(alreadySigned,admin).dossiers[0].guestSource.total,42);
 assert.equal(view(alreadySigned,admin).dossiers[2].guestSource.total,undefined);
 const m=adopted.catering[2];assert.throws(()=>applyPortal(adopted,{type:'issue',id:m.id,rev:m.rev,slot:'a'},admin,{digest:'abc',expires:'2029'}),/prénom/);
 function assertEqualGrey(s){assert(publicTeamState(s).portalOptions.every(o=>o.eventId));assert.equal(view(s,admin).teamEvents.length,0);}
});
test('les checklists vierges sont reconstruites ; les listes réellement modifiées sont conservées entières',()=>{
 const s=normalizeState(initialState());const ids=s.events.map(e=>e.id);const c=s.checklists.find(x=>x.event===ids[0]);c.comment='Note non vide';
 const encoded=JSON.parse(serializeState(s));assert(encoded.checklists.every(x=>x.event===ids[0]));assert.equal(encoded.checklists[0].comment,'Note non vide');
 const restored=normalizeState(encoded);assert.equal(restored.checklists.length,s.checklists.length);assert.equal(serializeState(restored),serializeState(s));
});

test('l’ordonnancement publie uniquement les lignes de production enregistrées',()=>{
 let s={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const q=applyPortal(s,{type:'create',a:'Léa',b:'Paul',date:'2028-07-26',place:'Lieu test'},admin);
 s=q.state; const act=(type,props={})=>{s=applyPortal(s,{id:q.id,rev:s.catering[0].rev,type,...props},admin).state;};
 assert.throws(()=>act('save-production-plan',{lines:[]}),/signée/);
 act('record-signature',{confirmed:true});
 act('edit',{fields:{adults:'40',welcome:'16:00',dinner:'20:00'}});
 assert.throws(()=>act('go'),/lignes de production/);
 const line={label:'Produit approuvé',quantity:1.75,unit:'kg',plannedDate:'2028-07-24'};
 act('save-production-plan',{lines:[line]});
 assert.equal(s.production.length,0);assert.equal(s.missions.length,0);
 act('go');assert.equal(s.production.length,1);assert.equal(s.production[0].quantity,1.75);
 assert.equal(s.production[0].label,'Produit approuvé');assert.equal(s.production[0].event,s.events[0].id);
 assert.equal(publicTeamState(s).portalStages[s.events[0].id],'ready');assert.throws(()=>act('go'),/figée/);
});

test('effectifs Le Cercle arrondis par tranche et maître d’hôtel systématique',()=>{
 assert.deepEqual(staffingTargets(81),{chefs:2,serveurs:4,maitreHotel:1});
 assert.deepEqual(staffingTargets(50),{chefs:1,serveurs:2,maitreHotel:1});
 assert.deepEqual(staffingTargets(51),{chefs:2,serveurs:3,maitreHotel:1});
 assert.deepEqual(staffingTargets(0),{chefs:1,serveurs:null,maitreHotel:1});
 assert.deepEqual(staffingTargets(14),{chefs:1,serveurs:0,maitreHotel:1});
 assert.deepEqual(staffingTargets(15),{chefs:1,serveurs:1,maitreHotel:1});
 assert(!staffingProgress(25,[{role:'Chef leader',people:[{person:'Chef test',status:'confirmed'}]}]).complete);
});