import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
import {accountCanAdminCatering} from './account-roles.ts';
registerHooks({resolve(specifier,ctx,next){if(ctx.parentURL?.includes('/lib/')&&['./model','./portal-fields','./contrat'].includes(specifier))return next(specifier+'.ts',ctx);return next(specifier,ctx)}});
const {actorFromDigest,applyPortal,digestKey,publicTeamState,view,randomKey,planCateringAdoption}=await import('./portal.ts');
const {initialState,normalizeState,serializeState,laboEvents,staffingTargets,staffingProgress,transition,missionHasHours,missionHoursLabel,duration}=await import('./model.ts');
const serviceMissions=s=>s.missions.filter(m=>m.role!=='Mise en place'&&m.role!=='Logistique');
const admin={siteAdmin:true,key:'owner',label:'Responsable',staff:true,admin:true};
const staff={key:'staff',label:'Traiteur',staff:true,admin:false};
test('liens uniques, compétences séparées, brouillon partagé, GO atomique avec le planning',async(t)=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-17T10:00:00Z')});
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
 const cam=actorFromDigest(s,ha,'2026-12-17T20:00:00.000Z'),alex=actorFromDigest(s,hb,'2026-12-17T20:00:00.000Z');
 assert(cam&&alex);assert.equal(cam.label,'Camille');assert.equal(alex.label,'Alex');assert.equal(view(s,admin).dossiers.find(d=>d.id===a).access.a,'2027-06-19T22:00:00.000Z');
 assert(actorFromDigest(s,ha,'2027-06-19T21:59:59.999Z'));
 assert(!actorFromDigest(s,ha,'2027-06-19T22:00:00.000Z'));
 assert.equal(view(s,cam).dossiers.length,1);assert.equal(view(s,staff).dossiers.length,2);assert(view(s,staff).dossiers.every(x=>!x.editable));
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
 assert.throws(()=>act('go',{noProduction:true}),/Validation du client/);act('approve',{},cam);assert.throws(()=>act('go',{noProduction:true}),/Fiche technique manquante.*dorade/);act('save-production-plan',{lines:[{recipe:'fiche-26-1',catalogVersion:2,label:'Filet de dorade',unit:'portions',quantity:93},{recipe:'fiche-12-1',catalogVersion:2,label:'Bar à œuf parfait',unit:'portions',quantity:93}]});act('go');assert.equal(s.events.length,1);assert.equal(s.events[0].guests,93);assert.equal(s.events[0].place,'Domaine corrigé');assert.equal(s.roadbooks[0].food.diner,'À définir · Filet de dorade');
 assert.equal(s.roadbooks[0].timeline.find(x=>x.label==='Entrée en salle').time,'20:15');assert.equal(serviceMissions(s).length,3);assert.deepEqual(serviceMissions(s).map(m=>m.capacity),[2,4,1]);assert(serviceMissions(s).every(m=>!missionHasHours(m)&&m.date==='2027-06-19'));assert.equal(s.production.length,2);
 assert.equal(publicTeamState(s).portalOptions.length,1);assert.equal(view(s,staff).dossiers.length,2);assert.equal(view(s,staff).dossiers[0].events.length,0);
 assert.throws(()=>act('edit',{fields:{adults:'2'}},cam),/figée/);assert.throws(()=>act('go'),/figée/);
 act('reopen');assert.equal(s.kitchenAlerts.length,1);act('edit',{fields:{main:'Saumon'}});assert.match(s.kitchenAlerts[0].text,/Saumon/);assert.throws(()=>act('go',{noProduction:true}),/Recontrôler/);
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
 s=approve(s,created.id);act('save-production-plan',{lines:[{recipe:'fiche-26-1',catalogVersion:2,label:'Dorade',unit:'portions',quantity:40}]});act('go');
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
 assert(alreadySigned.missions.some(m=>m.event==='cal-0'&&m.date==='2028-07-27'&&m.role==='Service'));
 assert(!alreadySigned.missions.some(m=>m.event==='cal-2'&&m.role==='Service'));
 const oldState={...alreadySigned,missions:adopted.missions,catering:alreadySigned.catering.map(d=>({...d,missionsOpenedAt:undefined}))};
 const fixture=normalizeState(initialState());
 oldState.workshops=structuredClone(fixture.workshops);
 oldState.workshopChecklists=structuredClone(fixture.workshopChecklists);
 oldState.cleaningCatalogs=structuredClone(fixture.cleaningCatalogs);
 assert(oldState.workshops.length>0);
 const batch={type:'open-import-staffing'};
 const incomplete=structuredClone(oldState);
 delete incomplete.catering[0].signedAt;
 incomplete.catering[0].status='confirmed';
 assert.throws(()=>applyPortal(incomplete,batch,admin),/53 dossiers/);
 assert.throws(()=>applyPortal({...oldState,catering:oldState.catering.slice(1)},batch,admin),/53 dossiers/);
 const before=structuredClone(oldState);
 const loaded=applyPortal(oldState,batch,admin).state;
 for(const key of Object.keys(before).filter(k=>!['catering','missions'].includes(k)))assert.deepEqual(loaded[key],before[key],key);
 assert.equal(serviceMissions(loaded).length,161); // 54 journées × 3 rôles, sauf 1 service à préciser
 assert.equal(loaded.missions.length,161+53*6);
 assert(loaded.missions.every(m=>!m.start&&!m.end&&!m.people.length&&duration(m)===0));
 assert.equal(new Set(loaded.missions.map(m=>m.id)).size,loaded.missions.length);
 assert.equal(loaded.missions.length,alreadySigned.missions.length);
 assert.deepEqual(applyPortal(loaded,{type:'open-import-staffing'},admin).state,loaded);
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
 act('edit',{fields:{adults:'40',welcome:'16:00',dinner:'20:00',formula:'Osmose'}});
 assert.throws(()=>act('go'),/lignes de production/);
 const line={recipe:'fiche-12-1',catalogVersion:1,label:'Produit approuvé',quantity:1.75,unit:'kg',plannedDate:'2028-07-24'};
 act('save-production-plan',{lines:[line]});
 assert.equal(s.production.length,0);assert.equal(serviceMissions(s).length,3);
 act('edit',{fields:{formula:'Osmose'}});s=approve(s,q.id);act('go');assert.equal(s.production.length,1);assert.equal(s.production[0].quantity,1.75);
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
test('mission sans horaire ouverte aux inscriptions, puis heures enregistrées au pointage réel',()=>{
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const state=initialState(),event=state.events[0].id,person='Personne test';
 let s=transition(state,{type:'mission',event,date:today,role:'Chef leader',start:'',end:'',capacity:1},[person]);
 const m=s.missions.at(-1),mission=m.id;
 assert.equal(duration(m),0);assert.equal(missionHoursLabel(m),'Horaires à préciser');
 assert.equal(s.clocks.length,state.clocks.length);
 s=transition(s,{type:'join',mission,person},[person]);assert.equal(s.missions.at(-1).people[0].status,'confirmed');
 s=transition(s,{type:'clockIn',mission,person},[person]);
 assert(s.clocks.at(-1).start);assert.equal(s.clocks.at(-1).end,null);
 s=transition(s,{type:'clockOut',id:s.clocks.at(-1).id,pause:0},[person]);assert(s.clocks.at(-1).end);
 assert.equal(s.missions.at(-1).start,'');assert.equal(s.missions.at(-1).end,'');
 const alt=transition(s,{type:'mission',event,date:today,role:'Service',start:'',end:'',capacity:1},[person]);
 assert.throws(()=>transition(alt,{type:'join',mission:alt.missions.at(-1).id,person},[person]),/chevauche/);
});
test('une baisse retire les places libres seulement et ne touche ni inscription ni mission manuelle',()=>{
 let s={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const q=applyPortal(s,{type:'create',a:'Léa',b:'Paul',date:'2028-07-26',place:'Lieu test'},admin);
 s=q.state; const act=(type,props={})=>{s=applyPortal(s,{id:q.id,rev:s.catering[0].rev,type,...props},admin).state;};
 act('edit',{fields:{adults:'51'}});act('record-signature',{confirmed:true});
 const chef=s.missions.find(m=>m.role==='Chef leader'),serveur=s.missions.find(m=>m.role==='Service');
 assert.equal(chef.capacity,2);assert.equal(serveur.capacity,3);
 serveur.people.push({person:'Personne déjà inscrite',status:'pending'});
 const manual={id:'manual',event:s.events[0].id,date:'2028-07-26',role:'Service',start:'17:00',end:'23:00',capacity:1,people:[]};
 s.missions.push(manual);
 act('edit',{fields:{adults:'14'}});
 assert.equal(s.missions.find(m=>m.id===chef.id).capacity,1);
 assert.deepEqual(s.missions.find(m=>m.id===manual.id),manual);
 const remaining=s.missions.find(m=>m.id===serveur.id);
 assert.equal(remaining.capacity,1);assert.deepEqual(remaining.people,serveur.people);
 assert.deepEqual(s.catering[0].staffingAlerts,[{date:'2028-07-26',role:'Service',needed:0,remaining:2}]);
 s.missions=s.missions.filter(m=>m.id!==manual.id);remaining.people=[];
 act('edit',{fields:{adults:'13'}});
 assert.equal(s.missions.some(m=>m.id===serveur.id),false);
 assert.deepEqual(s.catering[0].staffingAlerts,[]);
 assert.equal(s.production.length,0);
});
test('proposition des mariés acceptée : besoins et places suivent sans lancer le labo',()=>{
 const created=applyPortal(initialState(),{type:'create',a:'Test',b:'Exemple',date:'2028-07-26',place:'Lieu fictif'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const act=(type,props,actor=admin)=>{s=applyPortal(s,{id:created.id,rev:dossier().rev,type,...props},actor).state};
 act('edit',{fields:{adults:'80'}});
 act('record-signature',{confirmed:true});
 act('lock',{field:'adults'});
 act('propose',{field:'adults',value:'180'},{key:'test',label:'Test',caseId:created.id,slot:'a',admin:false,staff:false});
 assert.equal(dossier().staffingNeeds.serveurs,4);
 act('resolve',{proposal:dossier().proposals[0].id,accept:true});
 assert.deepEqual(dossier().staffingNeeds,{chefs:4,serveurs:8,maitreHotel:1});
 assert.deepEqual(serviceMissions(s).filter(m=>m.event===dossier().eventId).map(m=>m.capacity),[4,8,1]);
 for(const key of ['production','clocks','workshops','workshopChecklists','cleaningCatalogs'])assert.deepEqual(s[key],created.state[key]);
});
test('chaque journée doit être complète avec les effectifs du dossier signé',()=>{
 const dates=['2028-07-26','2028-07-27'];
 const mission=(role,date)=>({role,date,people:[{person:role,status:'confirmed'}]});
 const m=[mission('Chef leader',dates[0]),mission('Maître d’hôtel',dates[1])];
 assert(!staffingProgress(10,m,dates).complete);
 m.push(mission('Chef',dates[1]),mission("Maître d'hôtel",dates[0]));
 assert(staffingProgress(10,m,dates).complete);
 assert(!staffingProgress(10,m,dates,staffingTargets(80)).complete);
});

const leader={...staff,leader:true,key:'LE1'};
const reception={type:'create',kind:'Autre événement',occasion:'Anniversaire',title:'Les 60 ans de Louise',a:'Louise',date:'2029-01-11',place:'Domaine',brochure:'Entreprise'};
test('anniversaire copié, un seul contact, accès limités et validation sans dîner',()=>{
 const {state,id}=applyPortal(initialState(),{...reception,mode:'copy',formula:'Brunch',customTitle:'Matinée',customDetails:'Sans café'},leader);
 let s=normalizeState(JSON.parse(serializeState(state)));
 const run=(type,args={},actor=leader)=>{s=applyPortal(s,{id,type,rev:s.catering[0].rev,...args},actor).state};
 assert.equal(view(s,leader).dossiers[0].editable,true);
 assert.equal(view(s,{...leader,key:'LE2'}).dossiers[0].editable,false);
 assert.throws(()=>run('archive',{},{...leader,key:'LE2'}));
 assert.throws(()=>run('issue',{slot:'b'}));
 assert.throws(()=>run('edit',{fields:{mairie:'17:00'}}));
 run('edit',{fields:{adults:'85',welcome:'10:00',customDetails:'Avec thé'}});
 run('record-signature',{confirmed:true});
 assert.equal(s.events.at(-1).name,reception.title);
 assert.deepEqual(s.catering[0].staffingNeeds,{chefs:3,serveurs:4,maitreHotel:0});
 s=approve(s,id);run('save-production-plan',{lines:[{recipe:'fiche-2-1',catalogVersion:2,label:'Avec thé',unit:'portions',quantity:8}]});run('go');
 assert.match(s.roadbooks.at(-1).food.diner,/Avec thé/);
});
test('catalogues séparés, démarrage vierge et contrôle du type libre',()=>{
 const create=o=>applyPortal(initialState(),{...reception,...o},leader).state.catering[0];
 assert.throws(()=>create({occasion:''}));
 assert.throws(()=>create({brochure:''}));
 assert.throws(()=>create({kind:'Séminaire',formula:'Fusion'}));
 assert.throws(()=>create({kind:'Mariage'}));
 assert.equal(create({kind:'Cheffe privée',formula:'Éclipse'}).brochure,'Cheffe privée');
 assert.equal(create({kind:'Séminaire',formula:'Buffet Énergie Gourmande'}).brochure,'Entreprise');
 const d=create({mode:'blank',customTitle:'Pique-nique',customDetails:'Paniers individuels'});
 assert.equal(d.values.formula,'Sur mesure');
 assert.equal(d.values.customTitle,'Pique-nique');
});

test('type dédié pour un anniversaire traiteur, sans doublon avec les ateliers anniversaire au Labo',()=>{
 const kind='Anniversaire de réception';
 const args={...reception,kind,formula:'Symbiose'};
 const {state,id}=applyPortal(initialState(),args,admin);
 const d=state.catering.find(d=>d.id===id);
 assert.equal(d.occasion,kind);
 assert.equal(d.brochure,'Traiteur');
 assert.equal(d.values.formula,'Symbiose');
 assert.equal(d.names[1],'');
 assert.equal(view(state,admin).dossiers.find(d=>d.id===id).laboBirthday,false);
 assert.throws(()=>applyPortal(initialState(),{...args,title:'Anniversaire enfant',place:'Le Labo'},admin),/dans Ateliers/);
});

function approve(s,id){
 return applyPortal(s,{id,type:'approve',rev:s.catering.find(d=>d.id===id).rev},{key:'client',caseId:id,label:'Louise',slot:'a',admin:false,staff:false}).state;
}
test('livraison, ratios, révision client et GO restreint',()=>{
 let {state:s,id}=applyPortal(initialState(),{...reception,kind:'Séminaire',formula:'Plateaux repas'},leader);
 const act=(type,args={},a=leader)=>{s=applyPortal(s,{id,rev:s.catering[0].rev,type,...args},a).state};
 act('edit',{fields:{adults:'50',welcome:'11:00'}});
 act('record-signature',{confirmed:true});
 assert.deepEqual(serviceMissions(s).filter(m=>m.event===s.catering[0].eventId).map(m=>m.role),['Service chauffeur']);
 s=approve(s,id);
 const beforeParts=structuredClone(s.missions);
 act('edit',{fields:{part1:'102',part3:'70'}});
 assert.deepEqual(s.missions,beforeParts);
 assert(!s.catering[0].approvedAt);
 act('ratios',{ratios:{kitchen:40,service:25,drivers:2,hosts:0}});
 assert.deepEqual(s.catering[0].staffingNeeds,{chefs:2,serveurs:2,chauffeurs:2,maitreHotel:0});
 s=approve(s,id);
 assert.throws(()=>act('go',{noProduction:true},{...admin,siteAdmin:false}),/lecture seule/);
 act('go',{noProduction:true});
 assert.match(s.roadbooks.at(-1).comments.autres,/102/);
});

test('un GO révisé remplace le plan, garde les pointages et alerte la cuisine',()=>{
 let {state:s,id}=applyPortal(initialState(),{...reception,formula:'Brunch'},leader);
 const act=(type,args={})=>{s=applyPortal(s,{id,rev:s.catering[0].rev,type,...args},leader).state};
 const line={recipe:'fiche-12-1',catalogVersion:2,label:'Choux',quantity:24,unit:'pièces'};
 act('edit',{fields:{adults:'24',welcome:'10:00'}});
 act('record-signature',{confirmed:true});
 act('save-production-plan',{lines:[line]});
 s=approve(s,id);act('go');act('reopen');act('edit',{fields:{adults:'36'}});
 s=approve(s,id);assert.throws(()=>act('go'),/Recontrôler/);
 act('save-production-plan',{lines:[{...line,quantity:36}]});act('go');
 const lines=s.production.filter(x=>x.event===s.catering[0].eventId);
 assert.equal(lines.length,1);assert.equal(lines[0].quantity,36);assert.equal(lines[0].recipe,line.recipe);
 assert.equal(s.kitchenAlerts.length,4);assert.deepEqual(s.clocks,initialState().clocks);
});

test('mise en place dès signature : quatre jours au Labo, sans horaire, sans pointage ni GO',()=>{
 const empty={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],production:[],clocks:[]};
 const q=applyPortal(empty,{type:'create',a:'Léa',b:'Paul',date:'2029-01-02',place:'Lieu test'},admin);
 const d=q.state.catering[0];assert.equal(q.state.missions.length,0);
 const s=applyPortal(q.state,{id:q.id,rev:d.rev,type:'record-signature',confirmed:true},admin).state;
 const prep=s.missions.filter(m=>m.role==='Mise en place');
 assert.deepEqual(prep.map(m=>m.date),['2028-12-29','2028-12-30','2028-12-31','2029-01-01']);
 assert(prep.every(m=>m.event===s.catering[0].eventId&&!m.start&&!m.end&&m.capacity===4&&!m.people.length&&duration(m)===0));
 assert.deepEqual(s.production,[]);assert.deepEqual(s.clocks,[]);
 assert.deepEqual(view(s,admin).laboPrep,{missing:0,blocked:0});
 assert.deepEqual(applyPortal(s,{type:'open-labo-prep'},admin).state,s);
});

test('reprise Labo : avant le premier jour réel, sans doublon ni écriture hors périmètre',()=>{
 const q=applyPortal({...initialState(),events:[],workshops:[],missions:[],roadbooks:[],production:[],clocks:[]},{type:'create',a:'Léa',b:'Paul',date:'2029-01-02',place:'Lieu test'},admin);
 let s=applyPortal(q.state,{id:q.id,rev:q.state.catering[0].rev,type:'record-signature',confirmed:true},admin).state;
 const ev=s.events[0];ev.dates=['2029-01-04','2029-01-02','2029-01-03'];
 const manual={id:'manual-prep',event:ev.id,role:'Mise en place',date:'2028-12-29',start:'09:00',end:'11:00',capacity:2,people:[{person:'Lucie',status:'confirmed'}]};
 s.missions=[...serviceMissions(s),manual];s.workshops=[{id:'atelier-labo',date:'2028-12-30',atLabo:true}];
 const unsigned=applyPortal(s,{type:'create',a:'Nina',b:'Marc',date:'2029-01-04',place:'Autre lieu'},admin);
 s=unsigned.state;
 assert.equal(view(s,staff).laboPrep,undefined);
 assert.throws(()=>applyPortal(s,{type:'open-labo-prep'},staff),/administrateur/);
 assert.deepEqual(view(s,admin).laboPrep,{missing:2,blocked:1});
 const next=applyPortal(s,{type:'open-labo-prep'},admin).state;
 assert.deepEqual(next.missions.filter(m=>m.role==='Mise en place').map(m=>m.date),['2028-12-29','2028-12-31','2029-01-01']);
 assert.deepEqual(next.missions.find(m=>m.id===manual.id),manual);
 assert.deepEqual(serviceMissions(next),serviceMissions(s));
 assert.deepEqual(next.workshops,s.workshops);assert.deepEqual(next.production,s.production);
 assert.deepEqual(next.catering.find(d=>d.id===unsigned.id),s.catering.find(d=>d.id===unsigned.id));
 assert.deepEqual(view(next,admin).laboPrep,{missing:0,blocked:1});
 assert.deepEqual(applyPortal(next,{type:'open-labo-prep'},admin).state,next);
});

test('lecture interne globale, édition limitée et réattribution par l’administration Traiteur',()=>{
 const q=applyPortal(initialState(),{...reception},leader);
 let s=q.state;const d=()=>s.catering.find(d=>d.id===q.id);
 const other={...leader,key:'LE2',label:'Autre Leader'};
 const adminReadOnly={...admin,siteAdmin:false};
 const act=(type,args={},a=leader,ref)=>{s=applyPortal(s,{id:q.id,rev:d().rev,type,...args},a,undefined,ref).state};
 act('edit',{fields:{notes:'Informations pour le contact sur place',adults:'40'}});
 assert.equal(view(s,staff).dossiers[0].values.adults,'40');
 assert.equal(view(s,staff).dossiers[0].values.notes,undefined);
 assert.equal(view(s,other).dossiers[0].editable,false);
 assert.equal(view(s,adminReadOnly).dossiers[0].editable,false);
 assert.equal(view(s,staff).dossiers[0].access,undefined);
 assert.equal(view(s,{key:'external',caseId:'ailleurs',label:'Externe',staff:false,admin:false}).dossiers.length,0);
 assert.throws(()=>act('edit',{fields:{adults:'42'}},other),/lecture seule/);
 assert.throws(()=>act('edit',{fields:{adults:'42'}},adminReadOnly),/lecture seule/);
 assert.throws(()=>act('assign-leader',{leaderId:other.key},leader,{id:other.key,label:other.label}),/administration Traiteur/);
 assert.throws(()=>act('assign-leader',{leaderId:other.key},admin),/Leader expérience actif/);
 const auth={id:other.key,label:other.label};
 const lucie={...admin,key:'LU',label:'Lucie',siteAdmin:accountCanAdminCatering('lucie',['Responsable','Webmaster'])};
 act('assign-leader',{leaderId:other.key},lucie,auth);
 assert.equal(view(s,admin,[auth]).dossiers[0].ownerId,other.key);
 assert.equal(view(s,other).dossiers[0].editable,true);
 assert.equal(view(s,leader).dossiers[0].editable,false);
 assert.throws(()=>act('edit',{fields:{adults:'42'}},leader),/lecture seule/);
 act('edit',{fields:{adults:'42'}},other);
 assert.equal(d().values.adults,'42');
 assert.equal(d().events.filter(e=>e.text.includes('attribué')).length,1);
 act('assign-leader',{leaderId:other.key},admin,auth);
 assert.equal(d().events.filter(e=>e.text.includes('attribué')).length,1);
});

test('la dégustation offerte se planifie sans signature, accord ou production',()=>{
 let {state:s,id}=applyPortal({...initialState(),events:[],workshops:[],missions:[],roadbooks:[],production:[]},{...reception,kind:'Dégustation',title:'Dégustation de test'},leader);
 const act=(type,args={},a=leader)=>{s=applyPortal(s,{id,rev:s.catering[0].rev,type,...args},a).state};
 assert.equal(s.catering[0].occasion,'Dégustation');
 assert.equal(view(s,staff).dossiers[0].tasting,true);
 assert.throws(()=>act('record-signature',{confirmed:true}),/parcours commercial/);
 assert.throws(()=>act('go'),/parcours commercial/);
 assert.throws(()=>act('contract',{},admin),/parcours commercial/);
 act('plan-tasting');
 assert.equal(s.events[0].formula,'Dégustation offerte');assert.equal(s.events[0].budget,0);
 assert.equal(s.catering[0].status,'confirmed');
 assert.equal(s.catering[0].signedAt,undefined);assert.equal(s.catering[0].approvedAt,undefined);assert.equal(s.catering[0].goAt,undefined);
 assert.deepEqual(s.missions.map(m=>[m.date,m.role]),[
  ['2029-01-08','Mise en place'],['2029-01-09','Mise en place'],['2029-01-10','Mise en place'],['2029-01-10','Logistique']
 ]);
 assert(s.missions.every(m=>m.event===s.events[0].id&&m.capacity===(m.role==='Mise en place'?4:1)&&!m.start&&!m.end&&!m.people.length));
 assert.deepEqual(s.production,[]);
 assert.deepEqual(view(s,admin).tastingSupport,{prepMissing:0,prepBlocked:0,logisticsMissing:0});
 assert.deepEqual(applyPortal(s,{type:'open-tasting-missions'},admin).state,s);
});

test('reprise dégustations existantes : trois jours cuisine, logistique la veille uniquement, sans doublons',t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2027-01-02T08:00:00Z')});
 const empty={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],production:[],clocks:[]};
 const q=applyPortal(empty,{...reception,kind:'Dégustation',title:'Dégustation existante',date:'2027-01-09'},admin);
 const d=q.state.catering[0];const ev={id:'tasting-existing',date:'2027-01-09',name:'Dégustation',place:'Domaine',guests:10,budget:0,lat:null,lng:null};
 q.state.events.push(ev);d.linkedEventId=ev.id; // Import hérité, sans statut signé ou GO.
 const manual={id:'existing-prep',event:ev.id,role:'Mise en place',date:'2027-01-06',start:'09:00',end:'11:00',capacity:2,people:[{person:'Lucie',status:'confirmed'}]};
 const chef={id:'existing-chef',event:ev.id,role:'Chef leader',date:'2027-01-09',start:'',end:'',capacity:1,people:[]};
 q.state.missions.push(manual,chef);
 q.state.workshops.push({id:'conflict',date:'2027-01-07',atLabo:true});
 let s=applyPortal(q.state,{...reception,kind:'Dégustation',title:'Dégustation non planifiée',date:'2027-01-15'},admin).state;
 s=applyPortal(s,{...reception,date:'2027-01-30'},admin).state;
 assert.equal(view(s,staff).tastingSupport,undefined);
 assert.throws(()=>applyPortal(s,{type:'open-tasting-missions'},staff),/administrateur/);
 assert.deepEqual(view(s,admin).tastingSupport,{prepMissing:1,prepBlocked:1,logisticsMissing:1});
 assert.deepEqual(view(s,admin).laboPrep,{missing:0,blocked:0});
 assert.equal(view(s,admin).logisticsMissing,0);
 const next=applyPortal(s,{type:'open-tasting-missions'},admin).state;
 assert.deepEqual(next.missions.map(m=>[m.date,m.role]),[
  ['2027-01-06','Mise en place'],['2027-01-09','Chef leader'],['2027-01-08','Mise en place'],['2027-01-08','Logistique']
 ]);
 assert.deepEqual(next.missions.slice(0,2),[manual,chef]);
 assert.deepEqual(next.catering.slice(1),s.catering.slice(1));
 assert.equal(next.catering[0].signedAt,undefined);
 assert.equal(next.catering[0].goAt,undefined);
 assert.deepEqual(next.production,s.production);
 assert.deepEqual(next.workshops,s.workshops);
 assert.deepEqual(next.clocks,s.clocks);
 assert.deepEqual(view(next,admin).tastingSupport,{prepMissing:0,prepBlocked:1,logisticsMissing:0});
 assert.deepEqual(applyPortal(next,{type:'open-tasting-missions'},admin).state,next);
});

test('la vue client finalisée ne transmet pas les dates internes du GO',()=>{
 const q=applyPortal(initialState(),{type:'create',a:'Léa',b:'Paul',date:'2029-01-02',place:'Lieu test'},admin);
 const d=q.state.catering[0];d.status='confirmed';d.goAt='2028-12-01T10:00:00Z';
 const client={key:'client',caseId:q.id,label:'Léa',slot:'a',admin:false,staff:false};
 assert.equal(view(q.state,client).dossiers[0].stage,'ready');
 assert.equal(view(q.state,client).dossiers[0].goAt,undefined);
 assert.equal(view(q.state,admin).dossiers[0].goAt,d.goAt);
});

test('un anniversaire au Labo reste hors signature et hors missions automatiques',()=>{
 const s={...initialState(), events:[],workshops:[],missions:[],roadbooks:[],production:[],clocks:[]};
 const q={type:'create',kind:'Autre événement',occasion:'Anniversaire',title:'Anniversaire test',a:'Nina',date:'2029-01-02',place:'Le Labo',brochure:'Traiteur'};
 assert.throws(()=>applyPortal(s,q,admin),/dans Ateliers/);
 const ev={id:'birthday-test',name:'Anniversaire',place:'Le Labo',date:'2029-01-02',guests:10,budget:0,lat:null,lng:null};
 const ordinary=applyPortal(s,{...q,place:'Autre lieu'},admin);
 const d={...ordinary.state.catering[0],title:undefined,linkedEventId:ev.id,signedAt:'2026-12-01T10:00:00Z'};
 const legacy={...ordinary.state,events:[ev],catering:[d]};
 assert.deepEqual(view(legacy,admin).laboPrep,{missing:0,blocked:0});
 assert.deepEqual(applyPortal(legacy,{type:'open-labo-prep'},admin).state,legacy);
});

test('logistique signée : reprise future sans toucher aux ateliers ni recréer les missions',()=>{
 const empty={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],production:[]};
 const q=applyPortal(empty,{...reception,date:'2027-03-26',title:'Réception'},admin);
 const d=q.state.catering[0], e={id:'signed',name:'Réception',date:'2027-03-26',place:'Domaine'};
 q.state.events.push(e);d.eventId=e.id;
 d.signedAt='2026-12-16T08:00:00Z';e.dates=['2027-03-28','2027-03-26'];
 const manual={id:'manual',event:e.id,role:'Logistique',date:'2027-03-25',start:'08:00',end:'09:00',capacity:2,people:[]};
 q.state.missions.push(manual);
 const draft=applyPortal(q.state,{...reception,date:'2027-04-04',title:'Réception non signée'},admin);
 const birthday=applyPortal(draft.state,{...reception,date:'2027-04-08',title:'Anniversaire',place:'Domaine'},admin);
 birthday.state.catering.at(-1).signedAt=d.signedAt;
 birthday.state.catering.at(-1).eventId='birthday';
 birthday.state.events.push({id:'birthday',name:'Atelier anniversaire',date:'2027-04-08',place:'Au Labo'});
 assert.throws(()=>applyPortal(birthday.state,{type:'open-logistics'},staff),/administrateur/);
 assert.equal(view(birthday.state,admin).logisticsMissing,1);
 const result=applyPortal(birthday.state,{type:'open-logistics'},admin).state;
 assert.deepEqual(result.missions[0],manual);
 const back=result.missions[1];
 assert.deepEqual([back.event,back.date,back.role,back.start,back.end,back.capacity,back.people],[e.id,'2027-03-30','Logistique','','',1,[]]);
 assert.deepEqual(result.production,birthday.state.production);
 assert.deepEqual(result.workshops,birthday.state.workshops);
 assert.equal(view(result,admin).logisticsMissing,0);
 assert.deepEqual(applyPortal(result,{type:'open-logistics'},admin).state,result);
});

test('un lien de mariage existant garde son adresse, sans restaurer un accès expiré ou révoqué',()=>{
 const d={id:'wedding-test',status:'draft',occasion:'Mariage',names:['A','B'],values:{date:'2027-08-21'},keys:{a:{digest:'existing',expires:'2027-01-02T18:00:00.000Z'},b:{digest:'expired',expires:'2026-12-15T18:00:00.000Z'}}};
 const s={catering:[d]};
 assert.equal(actorFromDigest(s,'existing','2027-08-21T21:59:59.999Z')?.caseId,d.id);
 assert.equal(actorFromDigest(s,'existing','2027-08-21T22:00:00.000Z'),undefined);
 assert.equal(actorFromDigest(s,'expired','2027-01-03T00:00:00.000Z'),undefined);
 d.values.date='2027-12-18';
 assert.equal(actorFromDigest(s,'existing','2027-12-18T22:59:59.999Z')?.caseId,d.id);
 assert.equal(actorFromDigest(s,'existing','2027-12-18T23:00:00.000Z'),undefined);
 d.occasion='Dégustation';
 assert.equal(actorFromDigest(s,'existing','2027-01-03T00:00:00.000Z'),undefined);
 d.occasion='Mariage';
 d.status='archived';
 assert.equal(actorFromDigest(s,'existing','2027-01-03T00:00:00.000Z'),undefined);
 d.status='draft';
 delete d.keys.a;
 assert.equal(actorFromDigest(s,'existing','2027-01-03T00:00:00.000Z'),undefined);
});

test('un lien de catalogue reste une suggestion et ne remplace pas une ligne de production',()=>{
 let {state:s,id}=applyPortal(initialState(),{...reception,formula:'Brunch'},leader);
 const act=(type,args={},a=leader)=>{s=applyPortal(s,{id,rev:s.catering[0].rev,type,...args},a).state};
 const mapping={label:'Croissant au saumon',recipe:'xlsx-31'};
 assert.throws(()=>act('link-piece-recipe',mapping),/administration/);
 act('link-piece-recipe',mapping,admin);
 assert.equal(view(s,leader).pieceRecipes['croissant au saumon'],'xlsx-31');
 assert.equal(publicTeamState(s).pieceRecipes,undefined);
 act('edit',{fields:{adults:'40',welcome:'10:00',bites:'Croissant au saumon\nMini pissaladière'}});
 act('record-signature',{confirmed:true});
 s=approve(s,id);
 const line={recipe:'xlsx-31',catalogVersion:2,pieceId:'bites:croissant au saumon',label:'Croissants',unit:'pièces',quantity:40};
 act('save-production-plan',{lines:[line]});
 assert.throws(()=>act('go'),/Fiche technique manquante.*pissaladière/);
 act('save-production-plan',{lines:[line,{...line,recipe:'xlsx-69',pieceId:'bites:mini pissaladiere',label:'Pissaladières',purchased:true}]});
 act('go');
 assert.equal(s.production.filter(p=>p.event===s.catering[0].eventId).length,1);
 assert.equal(s.catering[0].productionPlan.filter(line=>line.purchased).length,1);
});

test('les choix culinaires signés sont enregistrés par case et les anciens choix ne sont pas effacés',()=>{
 let s={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(s,{type:'create',a:'Test',b:'Menu',date:'2027-06-20',place:'Domaine test'},admin);
 s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const act=(type,props={})=>{s=applyPortal(s,{id:created.id,rev:dossier().rev,type,...props},admin).state};
 act('edit',{fields:{formula:'Osmose',main:'Pad thaï au poulet',sides:'Légumes rôtis de saison',wine:'Sangria maison',cocktailWine:'Oui',wineColours:'Blanc\nRouge',welcomeFountains:'Citronnade'}});
 act('record-signature',{confirmed:true});
 act('edit',{fields:{dessert:'Pièce montée de choux et nougatine',chouxFlavours:'Vanille'}});
 assert.equal(dossier().values.wineColours,'Blanc\nRouge');
 assert.equal(dossier().values.chouxFlavours,'Vanille');
 assert.throws(()=>act('edit',{fields:{main:'Côte de bœuf au brasero'}}),/ne figure pas/);
 assert.equal(dossier().values.main,'Pad thaï au poulet');
 act('edit',{fields:{formula:'Fusion'}});
 assert.equal(dossier().values.main,'Pad thaï au poulet');
 act('edit',{fields:{main:'Tataki de bœuf aux saveurs thaï'}});
 assert.equal(dossier().values.main,'Tataki de bœuf aux saveurs thaï');
});

test('les options du déroulé sont conditionnelles, le dessert des mariés est réservé au leader',async()=>{
 const {soldPieces}=await import('./pieces-production.ts');
 const {activeServiceValues}=await import('./event-menu.ts');
 let s={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(s,{type:'create',a:'Test',b:'Accueil',date:'2027-07-18',place:'Domaine test',formula:'Osmose'},admin);
 const id=created.id;s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===id);
 const act=(type,props={},actor=admin)=>{s=applyPortal(s,{id,rev:dossier().rev,type,...props},actor).state};
 const token=await digestKey(randomKey());
 s=applyPortal(s,{id,rev:dossier().rev,type:'issue',slot:'a'},admin,{digest:token,expires:'2027-07-20T14:00:00Z'}).state;
 const client=actorFromDigest(s,token,'2026-12-22T09:00:00Z');
 assert(client);
 assert(!Object.hasOwn(view(s,client).dossiers[0].values,'dessertByCouple'));
 assert.throws(()=>act('edit',{fields:{dessertByCouple:'Oui'}},client),/Seul le responsable/);
 act('edit',{fields:{dessertByCouple:'Oui'}});
 assert.equal(view(s,client).dossiers[0].values.dessertByCouple,'Oui');
 assert.throws(()=>act('edit',{fields:{nightService:'Serveur'}}),/Activez d’abord/);
 act('edit',{fields:{bites:'Mini pissaladière',extraBites:'Mini lobster roll',extraBitesEnabled:'Oui',doubledBites:'Mini lobster roll',doubledBitesEnabled:'Oui',nightBar:'Oui',nightService:'Serveur',dinnerWine:'Oui',dinnerWineColours:'Rosé',cocktailChampagne:'Prosecco',dessertChampagne:'Crémant'}});
 assert.equal(soldPieces(dossier().values).find(p=>p.label==='Mini lobster roll').doubled,true);
 assert.throws(()=>act('edit',{fields:{doubledBites:'Choux fromager'}}),/choix disponibles/);
 act('edit',{fields:{extraBitesEnabled:'Non',nightBar:'Non'}});
 assert(!soldPieces(dossier().values).some(p=>p.label==='Mini lobster roll'));
 const visible=activeServiceValues(dossier().values);
 assert(!visible.nightService);assert(!visible.doubledBites);
 assert.equal(visible.dinnerWineColours,'Rosé');
 assert.equal(visible.cocktailChampagne,'Prosecco');assert.equal(visible.dessertChampagne,'Crémant');
 act('edit',{fields:{dessertByCouple:''}});
 assert(!Object.hasOwn(view(s,client).dossiers[0].values,'dessertByCouple'));
});

test('la dégustation ne nécessite ni formule ni signature pour cocher plusieurs cartes',()=>{
 let s={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(s,{type:'create',kind:'Dégustation',title:'Dégustation test',a:'Client test',date:'2027-06-20',place:'Domaine test'},admin);
 s=created.state;
 const id=created.id,dossier=()=>s.catering.find(d=>d.id===id);
 const edit=fields=>{s=applyPortal(s,{id,rev:dossier().rev,type:'edit',fields},admin).state};
 assert.equal(dossier().values.formula,'');
 assert.throws(()=>edit({formula:'Osmose'}),/n’a pas de formule/);
 edit({bites:'Mini lobster roll\nFalafels lentilles corail',main:'Pad thaï au poulet\nCôte de bœuf au brasero',sides:'Légumes rôtis de saison\nRatatouille',dessert:'Pièce montée de choux et nougatine\nAnanas rôti et flambé au brasero'});
 assert.equal(dossier().values.main,'Pad thaï au poulet\nCôte de bœuf au brasero');
 assert(!dossier().signedAt);
});

test('les effectifs de menus sont distincts et ne remplacent ni les enfants du Roadbook ni les données nominatives',async()=>{
 const {buildClientInterview}=await import('./client-interview-pdf.ts');
 let initial={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(initial,{type:'create',a:'Test',b:'Repas',date:'2027-07-18',place:'Domaine test',formula:'Osmose'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const edit=fields=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'edit',fields},admin).state};
 edit({children:'8',diet:'Note de service culinaire sans nom'});
 assert(!Object.hasOwn(dossier().values,'childMenuCount'));
 assert.throws(()=>edit({allergyGuestCount:'-1'}),/Effectif invalide/);
 assert.throws(()=>edit({childMenuCount:'1.5'}),/Effectif invalide/);
 const fields={childMenuCount:'6',childMenuDetails:'4 burgers et 2 fish & chips',vegetarianMenuCount:'4',veganMenuCount:'2',allergyGuestCount:'1'};
 edit(fields);
 assert.equal(dossier().values.children,'8');
 assert.equal(dossier().values.diet,'Note de service culinaire sans nom');
 for(const [key,value] of Object.entries(fields))assert.equal(dossier().values[key],value);
 const report=JSON.stringify(buildClientInterview(dossier()));
 for(const key of Object.keys(fields))assert(report.includes(key));
 edit({allergyGuestCount:'0'});
 assert.equal(dossier().values.allergyGuestCount,'0');
 edit({allergyGuestCount:''});
 assert.equal(dossier().values.allergyGuestCount,'');
});

test('les citronnades du welcome et du cocktail ont des variantes indépendantes',async()=>{
 const {activeServiceValues,serviceFieldVisible}=await import('./event-menu.ts');
 const {buildClientInterview}=await import('./client-interview-pdf.ts');
 const initial={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(initial,{type:'create',a:'Test',b:'Citron',date:'2027-07-18',place:'Domaine test',formula:'Osmose'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const edit=fields=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'edit',fields},admin).state};
 assert.throws(()=>edit({welcomeLemonadeStyle:'Classique'}),/Activez d’abord/);
 edit({welcomeFountains:'Citronnade',welcomeLemonadeStyle:'Classique',soft:'Citronnade',cocktailLemonadeStyle:'Version limonade'});
 assert.equal(dossier().values.welcomeLemonadeStyle,'Classique');
 assert.equal(dossier().values.cocktailLemonadeStyle,'Version limonade');
 const pdf=JSON.stringify(buildClientInterview(dossier()));
 assert(pdf.includes('Citronnade au welcome · variante'));
 assert(pdf.includes('Citronnade au cocktail · variante'));
 edit({soft:''});
 assert(!activeServiceValues(dossier().values).cocktailLemonadeStyle);
 assert.equal(activeServiceValues(dossier().values).welcomeLemonadeStyle,'Classique');
 edit({extraFountains:'Fontaine de citronnade supplémentaire'});
 assert.equal(activeServiceValues(dossier().values).cocktailLemonadeStyle,'Version limonade');
 assert(serviceFieldVisible('cocktailLemonadeStyle',{soft:'Jarre citronnade maison'}));
 assert.throws(()=>edit({cocktailLemonadeStyle:'Autre'}),/Ce choix n’est pas proposé/);
});

test('un client peut détailler les softs fournis et les précisions n’apparaissent que si elles sont actives',async()=>{
 const {activeServiceValues}=await import('./event-menu.ts');
 const {buildClientInterview}=await import('./client-interview-pdf.ts');
 const initial={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(initial,{type:'create',a:'Test',b:'Cocktail',date:'2027-07-18',place:'Domaine test',formula:'Osmose'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const digest=await digestKey(randomKey());
 s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'issue',slot:'a'},admin,{digest,expires:'2027-07-20T14:00:00Z'}).state;
 const client=actorFromDigest(s,digest,'2026-12-22T09:00:00Z');assert(client);
 const edit=fields=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'edit',fields},client).state};
 assert.throws(()=>edit({cocktailSoftChoices:'Coca'}),/Activez d’abord/);
 edit({soft:'Citronnade',cocktailSoftProvided:'Oui',cocktailSoftChoices:'Eau plate\nEau gazeuse\nCoca\nCoca zéro\nJus de fruits\nIce Tea\nAutres',cocktailJuiceFlavours:'Orange, pomme',cocktailSoftOther:'Ginger ale'});
 let visible=activeServiceValues(dossier().values);
 assert.equal(visible.soft,'Citronnade');assert.equal(visible.cocktailJuiceFlavours,'Orange, pomme');assert.equal(visible.cocktailSoftOther,'Ginger ale');
 assert.throws(()=>edit({cocktailSoftChoices:'Jus de fruits\nBoisson hors liste'}),/ne figure pas/);
 assert(JSON.stringify(buildClientInterview(dossier())).includes('Orange, pomme'));
 edit({cocktailSoftChoices:'Coca'});
 visible=activeServiceValues(dossier().values);
 assert(!visible.cocktailJuiceFlavours&&!visible.cocktailSoftOther);
 assert.equal(dossier().values.cocktailJuiceFlavours,'Orange, pomme');
 edit({cocktailSoftProvided:''});
 assert(!activeServiceValues(dossier().values).cocktailSoftChoices);
 assert.equal(dossier().values.soft,'Citronnade');
});

test('une seule case Softs ouvre les choix et reprend l’ancienne case sans migration',async()=>{
 const {activeServiceValues,serviceFields}=await import('./event-menu.ts');
 const {buildClientInterview}=await import('./client-interview-pdf.ts');
 const initial={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(initial,{type:'create',a:'Test',b:'Cocktail',date:'2027-07-18',place:'Domaine test',formula:'Osmose'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const edit=fields=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'edit',fields},admin).state};
 assert(!serviceFields.includes('cocktailSoftProvided'));
 edit({drinkOptions:'Thé et café'});
 // Choix de la nouvelle liste après une saisie datant de l’ancienne case.
 edit({cocktailSoftProvided:'Oui',cocktailSoftChoices:'Jus de fruits',cocktailJuiceFlavours:'Orange'});
 assert.equal(view(s,admin).dossiers.find(d=>d.id===created.id).values.drinkOptions,'Thé et café\nSofts');
 assert.equal(dossier().values.drinkOptions,'Thé et café');
 assert.equal(activeServiceValues(dossier().values).cocktailJuiceFlavours,'Orange');
 const pdf=JSON.stringify(buildClientInterview(dossier()));
 assert(pdf.includes('Orange'));assert(!pdf.includes('Le Cercle fournit les softs'));
 // Décocher Softs doit désactiver la fourniture même pour un ancien dossier.
 edit({drinkOptions:'Thé et café'});
 assert(!activeServiceValues(dossier().values).cocktailJuiceFlavours);
 assert.equal(dossier().values.cocktailSoftProvided,'');
 assert.equal(dossier().values.cocktailJuiceFlavours,'Orange');
 edit({drinkOptions:'Thé et café\nSofts'});
 assert.equal(activeServiceValues(dossier().values).cocktailJuiceFlavours,'Orange');
});

test('Book valide et sauvegarde les groupes de menus enfants sans modifier l’effectif précédent',async()=>{
 const {buildClientInterview}=await import('./client-interview-pdf.ts');
 const initial={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(initial,{type:'create',a:'Test',b:'Repas enfant',date:'2027-07-18',place:'Domaine test',formula:'Osmose'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const client={key:'client',caseId:created.id,label:'Test',slot:'a',admin:false,staff:false};
 const edit=(fields,actor=admin)=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'edit',fields},actor).state};
 edit({children:'8',childMenuCount:'6',childMenuDetails:'Ancien nombre communiqué'});
 assert.throws(()=>edit({childMenus:'3–9 ans · Burger-frites × -2'}),/invalide/);
 assert.throws(()=>edit({childMenus:'3–9 ans · Burger-frites × 3\n9–14 ans · Nuggets-frites × 5'}),/un seul menu/);
 edit({childMenus:'3–9 ans · Burger-frites × 3\n9–14 ans · Burger-frites × 5'},client);
 // The same eight children change their mind; subsequent edits replace rather than add.
 edit({childMenus:'3–9 ans · Fish and chips × 3\n9–14 ans · Fish and chips × 5'},client);
 s=JSON.parse(JSON.stringify(s)); // persisted state after a reload
 assert.equal(dossier().values.childMenus,'3–9 ans · Fish and chips × 3\n9–14 ans · Fish and chips × 5');
 assert.equal(view(s,client).dossiers.find(d=>d.id===created.id).values.childMenus,dossier().values.childMenus);
 assert.equal(dossier().values.children,'8');
 assert.equal(dossier().values.childMenuCount,'6');
 const rows=buildClientInterview(dossier()).sections.flatMap(s=>s.rows);
 assert(rows.find(x=>x.id==='childMenus')?.value.includes('Fish and chips × 3'));
 assert(!JSON.stringify(rows).includes('Burger-frites'));
 assert(!rows.some(x=>x.id==='childMenuDetails'));
 assert.equal(dossier().values.childMenuDetails,'Ancien nombre communiqué');
 assert(!rows.some(x=>x.id==='childMenuCount'));
 edit({childMenus:''});
 const cleared=buildClientInterview(dossier()).sections.flatMap(s=>s.rows);
 assert(!cleared.some(x=>x.id==='childMenuCount'||x.id==='childMenuDetails'));
 assert.equal(dossier().values.children,'8');
});

test('le GO transmet les repères de quantité au Roadbook sans remplacer le plan validé',()=>{
 let s={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(s,{type:'create',a:'Test',b:'GO portions',date:'2027-07-18',place:'Domaine test',formula:'Osmose'},admin);
 s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const act=(type,props={})=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type,...props},admin).state};
 act('edit',{fields:{adults:'40',children:'7',providers:'3',part0:'0',part1:'1',cocktailAdultCount:'42',welcome:'17:00',dinner:'20:00',welcomeFountains:'Citronnade',bites:'Mini pissaladière',main:'Filet de dorade, sauce vierge',distinctSpecialMealCount:'3',veganCheese:'Oui',veganCheeseCount:'5',childMenus:'3–9 ans · Burger-frites × 4\n9–14 ans · Burger-frites × 3'}});
 act('edit',{fields:{childMenus:'3–9 ans · Fish and chips × 4\n9–14 ans · Fish and chips × 3'}});
 act('record-signature',{confirmed:true});
 s=approve(s,created.id);
 act('save-production-plan',{lines:[{recipe:'xlsx-69',catalogVersion:2,label:'Mini pissaladière',unit:'pièces',quantity:45},{recipe:'fiche-26-1',catalogVersion:2,label:'Filet de dorade, sauce vierge',unit:'portions',quantity:40}]});
 act('go');
 assert.match(s.roadbooks[0].food.welcomer,/Repère plaquette : Citronnade : 2 fontaines/);
 assert.match(s.roadbooks[0].food.cocktail,/42 exemplaire.*\+1 convive supplémentaire · 48 au total/);
 assert.match(s.roadbooks[0].food.diner,/40 portion\(s\) standard.*3 repas de remplacement/);
 assert.match(s.roadbooks[0].food.diner,/Fish and chips × 4/);
 assert.match(s.roadbooks[0].food.diner,/Fish and chips × 3/);
 assert.doesNotMatch(s.roadbooks[0].food.diner,/Burger-frites/);
 assert.match(s.roadbooks[0].food.diner,/Fauxmage végan : 5 portion/);
 assert.equal(s.production.find(row=>row.label==='Mini pissaladière').quantity,45);
});

test('les eaux se choisissent séparément et les cases des bars activent leurs champs libres',async()=>{
 const {activeServiceValues,serviceFields,withLegacyDrinkOptions}=await import('./event-menu.ts');
 const {buildClientInterview}=await import('./client-interview-pdf.ts');
 const initial={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(initial,{type:'create',a:'Test',b:'Bars',date:'2027-07-18',place:'Domaine test',formula:'Osmose'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const edit=fields=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'edit',fields},admin).state};
 const legacy={drinkOptions:'Eaux plates et gazeuses\nSofts',nightBar:'Oui'};
 assert.equal(withLegacyDrinkOptions(legacy).drinkOptions,'Eau plate\nEau gazeuse\nSofts\nBar de nuit');
 assert.equal(legacy.drinkOptions,'Eaux plates et gazeuses\nSofts');
 assert(!serviceFields.includes('nightBar'));
 assert.throws(()=>edit({cocktailBarNotes:'Spritz maison'}),/Activez d’abord/);
 edit({nightBar:'Oui',nightService:'Serveur'});
 assert(view(s,admin).dossiers.find(d=>d.id===created.id).values.drinkOptions.includes('Bar de nuit'));
 edit({drinkOptions:'Eau gazeuse\nBar à cocktails\nBar de nuit',cocktailBarNotes:'Spritz maison et sans alcool',nightAlcoholSupplier:'Les mariés',nightBarNotes:'Prévoir glace et verrerie'});
 let visible=activeServiceValues(dossier().values);
 assert.equal(visible.nightService,'Serveur');
 assert(!visible.drinkOptions.split('\n').includes('Eau plate'));
 assert(JSON.stringify(buildClientInterview(dossier())).includes('Prévoir glace et verrerie'));
 edit({drinkOptions:'Eau plate'});
 visible=activeServiceValues(dossier().values);
 assert.equal(visible.drinkOptions,'Eau plate');
 assert(!visible.nightService&&!visible.nightBarNotes&&!visible.cocktailBarNotes);
 assert.equal(dossier().values.cocktailBarNotes,'Spritz maison et sans alcool');
 edit({drinkOptions:'Eau plate\nBar à cocktails'});
 assert.equal(activeServiceValues(dossier().values).cocktailBarNotes,'Spritz maison et sans alcool');
});

test('les options du repas complètent une formule sans remplacer son entrée incluse',async()=>{
 const {activeServiceValues}=await import('./event-menu.ts');
 const {starterPlanned}=await import('./portal-fields.ts');
 const {soldPieces}=await import('./pieces-production.ts');
 const initial={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(initial,{type:'create',a:'Test',b:'Repas',date:'2027-07-18',place:'Domaine test',formula:'Symbiose'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const edit=fields=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'edit',fields},admin).state};
 assert.throws(()=>edit({optionalStarter:'Pissaladière'}),/Activez d’abord/);
 edit({starterOptionEnabled:'Oui',optionalStarter:'Pissaladière',amuseOptionEnabled:'Oui',optionalAmuse:'Raviole du moment',starterTime:'20:15'});
 assert(starterPlanned(dossier().values));
 assert.deepEqual(soldPieces(dossier().values).map(x=>x.label),['Raviole du moment','Pissaladière']);
 edit({amuseOptionEnabled:''});
 assert(!activeServiceValues(dossier().values).optionalAmuse);assert.equal(dossier().values.optionalAmuse,'Raviole du moment');
 edit({formula:'Osmose',starter:'Tartare de truite, citron caviar'});
 assert(!activeServiceValues(dossier().values).optionalStarter);assert.equal(dossier().values.optionalStarter,'Pissaladière');
 assert(soldPieces(dossier().values).some(x=>x.label==='Tartare de truite, citron caviar'));
 assert(!soldPieces(dossier().values).some(x=>x.label==='Pissaladière'));
 assert.throws(()=>edit({optionalStarter:'Tarte tatin de légumes de saison'}),/Activez d’abord/);
 assert.equal(activeServiceValues({optionalStarter:'Pissaladière'},true).optionalStarter,'Pissaladière');
});

test('le fauxmage est un choix de fromage distinct, avec un nombre séparé et conditionnel',async()=>{
 const {activeServiceValues}=await import('./event-menu.ts');
 const {buildClientInterview}=await import('./client-interview-pdf.ts');
 const initial={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(initial,{type:'create',a:'Test',b:'Fauxmage',date:'2027-07-18',place:'Domaine test',formula:'Symbiose'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const edit=fields=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'edit',fields},admin).state};
 assert.throws(()=>edit({veganCheeseCount:'3'}),/Activez d’abord/);
 edit({cheese:'Plateau de fromages',veganCheese:'Oui',veganMenuCount:'4'});
 assert.throws(()=>edit({veganCheeseCount:'0'}),/au moins une portion/);
 edit({veganCheeseCount:'3'});
 assert.equal(activeServiceValues(dossier().values).veganCheeseCount,'3');
 assert.equal(dossier().values.veganMenuCount,'4');
 assert(JSON.stringify(buildClientInterview(dossier())).includes('Nombre de portions de fauxmage végan'));
 edit({veganCheese:''});
 assert(!activeServiceValues(dossier().values).veganCheeseCount);
 assert.equal(dossier().values.veganCheeseCount,'3');
 assert.equal(dossier().values.cheese,'Plateau de fromages');
});

test('brunch, Champagne Tower et prestations de nuit gardent chacun leurs choix',async()=>{
 const {activeServiceValues}=await import('./event-menu.ts');
 const initial={...initialState(),events:[],workshops:[],missions:[],roadbooks:[],checklists:[],production:[]};
 const created=applyPortal(initial,{type:'create',a:'Test',b:'Soirée',date:'2027-07-18',place:'Domaine test',formula:'Osmose'},admin);
 let s=created.state;
 const dossier=()=>s.catering.find(d=>d.id===created.id);
 const edit=fields=>{s=applyPortal(s,{id:dossier().id,rev:dossier().rev,type:'edit',fields},admin).state};
 edit({cocktailChampagneTower:'Oui',dessertChampagneTower:'Oui'});
 edit({cocktailChampagneTower:''});
 assert.equal(dossier().values.dessertChampagneTower,'Oui');
 assert.throws(()=>edit({snackChoices:'Cakes salés'}),/Activez d’abord/);
 edit({snackEnabled:'Oui',snackChoices:'Cakes salés\nMini hot-dogs et sauces'});
 assert.throws(()=>edit({nightProvidedByCouple:'Glaçons et verrerie'}),/Activez d’abord/);
 edit({drinkOptions:'Bar de nuit',nightProvidedByCouple:'Glaçons et verrerie'});
 assert.equal(activeServiceValues(dossier().values).nightProvidedByCouple,'Glaçons et verrerie');
 edit({drinkOptions:'',snackEnabled:''});
 assert(!activeServiceValues(dossier().values).nightProvidedByCouple);
 assert(!activeServiceValues(dossier().values).snackChoices);
 assert.equal(dossier().values.snackChoices,'Cakes salés\nMini hot-dogs et sauces');
 edit({brunchType:'Brunch Banquet',brunch:'Bagel de saison\nBrioche perdue'});
 assert.throws(()=>edit({brunch:'Bar à burgers'}),/ne figure pas/);
 edit({brunchType:'Brunch Party',brunch:'Bar à burgers'});
 assert.equal(dossier().values.brunch,'Bar à burgers');
});


test('élargit uniquement les futures mises en place automatiques actives en préservant les affectations',()=>{
 const q=applyPortal({...initialState(),events:[],workshops:[],missions:[],roadbooks:[],production:[],clocks:[]},{type:'create',a:'Léa',b:'Paul',date:'2029-01-02',place:'Lieu test'},admin);
 let s=applyPortal(q.state,{id:q.id,rev:q.state.catering[0].rev,type:'record-signature',confirmed:true},admin).state;
 const prep=s.missions.filter(m=>m.role==='Mise en place');
 assert(prep.every(m=>m.capacity===4));
 prep.forEach(m=>m.capacity=1);prep[0].people=[{person:'Lucie',status:'confirmed'}];
 const manual={...prep[0],id:'manual-prep',capacity:2};const legacy={...prep[0],id:'imported-prep',capacity:1};const timed={...prep[0],id:'manual-timed',capacity:1,start:'09:00',end:'11:00'};const past={...prep[0],id:'traiteur-prep-past',date:'2020-01-01'};
 const large={...prep[0],id:'traiteur-prep-large',capacity:5};s.missions.push(manual,legacy,timed,past,large);
 assert.equal(view(s,admin).prepCapacityMissing,5);assert.equal(view(s,staff).prepCapacityMissing,undefined);
 assert.throws(()=>applyPortal(s,{type:'expand-prep-capacity'},staff),/administrateur/);
 const next=applyPortal(s,{type:'expand-prep-capacity'},admin).state;
 assert.deepEqual(next.missions,s.missions.map(m=>(prep.some(p=>p.id===m.id)||m.id===legacy.id)?{...m,capacity:4}:m));
 assert.equal(view(next,admin).prepCapacityMissing,0);assert.deepEqual(applyPortal(next,{type:'expand-prep-capacity'},admin).state,next);
});
