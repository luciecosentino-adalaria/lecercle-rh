import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bookHours,bookStages,chouxDessert} from '../lib/book-details';
import {emptyProductionState,blankRoadbook,normalizeState,serializeState} from '../lib/model';
import {dossierFields} from '../lib/portal-fields';
import {applyPortal,publicTeamState,view,type Actor,type PortalState} from '../lib/portal';
import {roadTimelineRows} from '../lib/book-timeline';
import {clientTimeline} from '../lib/client-roadbook-recap';
import {buildClientInterview} from '../lib/client-interview-pdf';
import {roadbookModelFields} from '../lib/roadbook-model-fields';

const admin:Actor={key:'p',label:'Responsable',staff:true,admin:true,siteAdmin:true};
const lead:Actor={key:'l',label:'Leader',staff:true,admin:false,leader:true};
const staff:Actor={key:'s',label:'Autre équipier',staff:true,admin:false};
const client:Actor={key:'d:a',label:'Lucie fictive',staff:false,admin:false,caseId:'d',slot:'a'};
const event={id:'event-fixture',name:'Mariage test',date:'2027-07-12',place:'Lieu fictif',guests:40,budget:0,lat:null,lng:null};
function fixture():PortalState{
 const s=emptyProductionState();
 s.events.push(event);s.roadbooks.push(blankRoadbook(event.id));
 return {...s,catering:[{id:'d',rev:1,names:['Camille','Sacha'],ownerId:'l',occasion:'Mariage',values:{
  date:event.date,place:event.place,adults:'40',formula:'Osmose',welcome:'17:00',dinner:'20:00',photo:'18:00',cakeTime:'23:30',
 },linkedEventId:event.id,eventId:event.id,locks:[],status:'draft',signedAt:'2026-12-01',approvedAt:'2026-12-02',keys:{},events:[],proposals:[],accord:{}}]};
}
const act=(s:PortalState,body:Record<string,unknown>,actor:Actor=admin)=>applyPortal(s,{id:'d',rev:s.catering![0].rev,...body},actor).state;

test('Les anciens débuts restent lisibles; chaque temps fort reçoit une fin facultative',()=>{
 const initial=fixture();
 assert.equal(bookHours(initial.catering![0].values,'photo'),'18:00');
 const ids=dossierFields(true,false).road.map(f=>f.id);
 assert.ok(bookStages.every(stage=>ids.includes(stage)&&ids.includes(stage+'End')));
 assert.ok(!dossierFields(false,false).road.some(f=>f.id==='ceremonyEnd'));
 const reloaded=normalizeState(JSON.parse(serializeState(act(initial,{type:'edit',fields:{
  photoEnd:'18:30',ceremonyEnd:'17:20',cocktail:'18:45',cocktailEnd:'19:45',dinnerEnd:'22:15',cakeTimeEnd:'00:10',
 }},client)))) as PortalState;
 const v=reloaded.catering![0].values;
 assert.equal(bookHours(v,'photo'),'18:00 – 18:30');
 assert.equal(bookHours(v,'cakeTime'),'23:30 – 00:10 (J+1)');
 assert.equal(clientTimeline(v,{wedding:true,starter:true}).find(x=>x.id==='ceremony')?.when,'Fin : 17:20');
 assert.match(roadbookModelFields(reloaded.catering![0],new Date()).t_04_h as string,/18:00.*18:30/);
 assert.throws(()=>act(initial,{type:'edit',fields:{cocktailEnd:'24:10'}}),{status:400});
});

test('Les fins sont transmises au roadbook équipe, même pour les étapes qui traversent minuit',()=>{
 const edited=act(fixture(),{type:'edit',fields:{dinnerEnd:'22:10',cakeTimeEnd:'00:10'}});
 const approved=act(edited,{type:'approve'},client);
 const s=act(approved,{type:'go',noProduction:true});
 const rows=s.roadbooks[0].timeline;
 const meal=rows.find(x=>x.label==='Entrée en salle');
 assert.equal(meal?.time,'20:00');
 assert.match(meal?.note||'',/Fin du temps fort : 22:10/);
 assert.match(rows.find(x=>x.label==='Dessert')?.note||'',/00:10 \(J\+1\)/);
 assert.ok(!rows.some(x=>x.label==='Dîner'));
 const reopened=act(s,{type:'reopen'});
 const cleared=act(reopened,{type:'edit',fields:{dinnerEnd:''}});
 const refreshed=act(act(cleared,{type:'approve'},client),{type:'go',noProduction:true});
 assert.doesNotMatch(refreshed.roadbooks[0].timeline.find(x=>x.label==='Entrée en salle')?.note||'',/22:10/);
});

test('Les arômes sélectionnés, distincts des pièces cocktail, sont visibles en PDF client',()=>{
 const s=act(fixture(),{type:'edit',fields:{dessert:chouxDessert,chouxFlavours:'Framboise\nVanille\nVanille'}},client);
 const d=view(s,client).dossiers[0];
 assert.equal(d.values.chouxFlavours,'Vanille\nFramboise');
 assert.match(JSON.stringify(buildClientInterview(d)),/Vanille, Framboise/);
 assert.throws(()=>act(s,{type:'edit',fields:{chouxFlavours:'Inexistant'}}),{status:400});
 assert.throws(()=>act(s,{type:'edit',fields:{chouxFlavours:'Praliné\nFramboise\nVanille'}}),/deux arômes/);
 const praline=act(s,{type:'edit',fields:{chouxFlavours:'Framboise\nPraliné'}},client);
 assert.equal(view(praline,client).dossiers[0].values.chouxFlavours,'Praliné\nFramboise');
 const legacy=structuredClone(s);
 legacy.catering![0].values.chouxFlavours='Vanille\nChocolat\nPassion\nFramboise';
 const reduced=act(legacy,{type:'edit',fields:{chouxFlavours:'Vanille\nChocolat\nFramboise'}},client);
 assert.match(view(reduced,client).dossiers[0].values.chouxFlavours,/Chocolat/);
 assert.throws(()=>act(reduced,{type:'edit',fields:{chouxFlavours:'Praliné\nChocolat\nFramboise'}},client),/deux arômes/);

 const other=act(s,{type:'edit',fields:{dessert:'Wedding cake'}});
 assert.doesNotMatch(JSON.stringify(buildClientInterview(view(other,client).dossiers[0])),/Framboise/);
});

test('Les prénoms, tables, régimes et allergies restent dans le dossier du responsable',()=>{
 const rows=[
  {kind:'diet',firstName:' Camille test ',table:'8',diet:'Végan'},
  {kind:'allergy',firstName:'Max-fixture',table:'12 bis',allergen:'Arachide-fixture',details:'Traces-fixture'},
 ];
 const state=act(fixture(),{type:'save-guest-food',rows},lead);
 const s=normalizeState(JSON.parse(serializeState(state))) as PortalState;
 assert.deepEqual(view(s,lead).dossiers[0].guestFood,[{...rows[0],firstName:'Camille test'},rows[1]]);
 for(const output of [view(s,client),view(s,staff),publicTeamState(s),buildClientInterview(view(s,admin).dossiers[0])]){
  assert.doesNotMatch(JSON.stringify(output),/Camille test|Max-fixture|12 bis|Arachide-fixture|Traces-fixture/);
 }
 assert.doesNotMatch(JSON.stringify(s.catering![0].events),/Max-fixture|Arachide-fixture/);
 assert.equal(s.catering![0].approvedAt,'2026-12-02');
 assert.throws(()=>act(s,{type:'save-guest-food',rows},client),{status:403});
 assert.throws(()=>act(s,{type:'save-guest-food',rows},staff),{status:403});
 assert.throws(()=>act(s,{type:'save-guest-food',rows:[{...rows[1],allergen:''}]},lead),{status:400});
 assert.equal(act(s,{type:'save-guest-food',rows:[]},lead).catering![0].guestFood,undefined);
});

test('les effectifs des quatre régimes mettent à jour le total sans exposer les prénoms',()=>{
 const rows=[
  {kind:'diet',firstName:'NOM-DIETE-FICTIF',table:'TABLE-DIETE-FICTIVE',diet:'Végétarien',slot:5},
  {kind:'allergy',firstName:'NOM-ALLERGIE-FICTIF',table:'12',allergen:'Arachide',details:''},
 ];
 const dietCounts={'Végétarien':'5','Végan':'2',Halal:'3',Casher:'1'};
 const state=act(fixture(),{type:'save-guest-food',rows,dietCounts},lead);
 const saved=state.catering![0];
 assert.equal(saved.values.distinctSpecialMealCount,'11');
 assert.deepEqual([saved.values.vegetarianMenuCount,saved.values.veganMenuCount,saved.values.halalMenuCount,saved.values.kosherMenuCount],['5','2','3','1']);
 assert.equal(view(state,lead).dossiers[0].guestFood?.[0].kind,'diet');
 assert.deepEqual(view(state,lead).dossiers[0].guestFood?.[0],rows[0]);
 for(const output of [view(state,client),view(state,staff),publicTeamState(state),buildClientInterview(view(state,admin).dossiers[0]),roadbookModelFields(saved,new Date('2026-12-22'))]){
  assert.doesNotMatch(JSON.stringify(output),/NOM-DIETE-FICTIF|TABLE-DIETE-FICTIVE|NOM-ALLERGIE-FICTIF/);
 }
 assert.throws(()=>act(state,{type:'save-guest-food',rows,dietCounts:{...dietCounts,'Végétarien':'4'}},lead),/effectif du régime/);
 assert.throws(()=>act(state,{type:'save-guest-food',rows:[rows[0],rows[0]],dietCounts},lead),/effectif du régime/);
 assert.throws(()=>act(state,{type:'save-guest-food',rows,dietCounts},client),{status:403});
 const legacy=fixture();legacy.catering![0].values.distinctSpecialMealCount='12';
 assert.equal(act(legacy,{type:'save-guest-food',rows:[rows[1]]},lead).catering![0].values.distinctSpecialMealCount,'12');
});

test('les arômes des macarons sont enregistrés séparément des choux et masqués hors option',()=>{
 const state=act(fixture(),{type:'edit',fields:{dessert:'Pièce montée en macarons',macaronFlavours:'Citron et chocolat'}},lead);
 const d=state.catering![0];
 assert.equal(d.values.macaronFlavours,'Citron et chocolat');
 assert.match(String(roadbookModelFields(d,new Date('2026-12-22')).f_gateau),/Arômes des macarons : Citron et chocolat/);
 const changed=act(state,{type:'edit',fields:{dessert:chouxDessert}},lead).catering![0];
 assert.equal(changed.values.macaronFlavours,'Citron et chocolat');
 assert.doesNotMatch(JSON.stringify(buildClientInterview(changed)),/Citron et chocolat/);
 assert.throws(()=>act(state,{type:'edit',fields:{dessert:chouxDessert,macaronFlavours:'Vanille'}},lead),/option/);
});

test('l’entremets simple a son commentaire, distinct du bar à desserts',()=>{
 const state=act(fixture(),{type:'edit',fields:{dessert:'Entremets',entremetsNotes:'Format rectangulaire'}},lead);
 const d=state.catering![0];
 assert.equal(d.values.entremetsNotes,'Format rectangulaire');
 assert.match(String(roadbookModelFields(d,new Date('2026-12-22')).f_gateau),/Commentaire pour l’entremets : Format rectangulaire/);
 const dessertBar='Bar à desserts : un entremets et deux desserts individuels';
 const changed=act(state,{type:'edit',fields:{dessert:dessertBar}},lead).catering![0];
 assert.equal(changed.values.entremetsNotes,'Format rectangulaire');
 assert.doesNotMatch(JSON.stringify(buildClientInterview(changed)),/Format rectangulaire/);
 assert.throws(()=>act(state,{type:'edit',fields:{dessert:dessertBar,entremetsNotes:'Citron'}},lead),/option/);
});

test('Le déroulé du mariage regroupe les horaires et lieux par moment, jusqu’au brunch suivant',()=>{
 const initial=fixture();
 const state=act(initial,{type:'edit',fields:{
  tastingDate:'2027-03-22',
  welcomeDate:'2027-07-12',welcomeEndDate:'2027-07-12',welcomeEnd:'17:45',welcomePlace:'Préau',
  snackBarScheduled:'Oui',snackBarTime:'17:45',snackBarTimeEnd:'18:00',snackBarPlace:'Salon',
  ceremony:'18:00',ceremonyEnd:'18:20',ceremonyPlace:'Parc',
  photoEnd:'18:30',photoLocation:'Tonnelle',
  cocktailTwoSteps:'Oui',cocktailDrinks:'18:40',cocktailDrinksEnd:'19:00',cocktailDrinksPlace:'Jardin',
  cocktail:'19:00',cocktailEnd:'20:00',cocktailPlace:'Terrasse',
  stationName:'Bar à mezzés',stationTime:'19:15',stationTimeEnd:'19:45',stationPlace:'Terrasse haute',
  dinnerPlace:'Grande salle',festiveEntrance:'Oui',amuseTime:'20:10',amusePlace:'Salle principale',
  starterTime:'20:30',starterPlace:'Salle principale',mainTime:'21:00',mainPlace:'Salle principale',
  cheeseTime:'22:00',cheesePlace:'Salle principale',trouNormandTime:'22:30',trouNormandPlace:'Cour',
  cakePlace:'Jardin',dance:'23:45',dancePlace:'Salle de bal',night:'00:15',nightPlace:'Cave',
  serviceFinishTime:'02:00',brunchInterview:'Oui',brunchDate:'2027-07-13',brunchTime:'11:00',brunchTimeEnd:'14:30',brunchPlace:'Verrière',
 }},client);
 const s=normalizeState(JSON.parse(serializeState(state))) as PortalState;
 const d=s.catering![0],v=d.values;
 assert.equal(v.tastingDate,'2027-03-22');
 assert.equal(v.date,initial.catering![0].values.date);
 assert.equal(v.welcome,'17:00');
 const timeline=clientTimeline(v,{wedding:true,starter:true});
 assert.deepEqual(timeline.map(row=>row.id),['welcome','snackBarTime','ceremony','photo','cocktailDrinks','cocktail','stationTime','dinner','amuseTime','starterTime','mainTime','cheeseTime','trouNormandTime','cakeTime','dance','night','serviceFinishTime','brunchTime']);
 assert.match(timeline[0].when,/12\/07\/2027 17:00/);
 assert.equal(timeline.find(row=>row.id==='cocktailDrinks')?.place,'Jardin');
 assert.equal(timeline.find(row=>row.id==='cocktail')?.place,'Terrasse');
 const report=JSON.stringify(buildClientInterview(d));
 assert.match(report,/Date de dégustation.*22\/03\/2027/);
 assert.match(report,/13\/07\/2027.*Verrière/);
 assert.match(report,/Entrée festive : Oui/);
 const pdf=roadbookModelFields(d,new Date());
 assert.match(String(pdf.t_notes),/Cocktail · boissons seules.*Jardin/);
 const go=act(act(s,{type:'approve'},client),{type:'go',noProduction:true});
 const rows=go.roadbooks[0].timeline;
 assert.match(rows.find(row=>row.label==='Entrée en salle')?.note??'',/Entrée festive : Oui/);
 assert.match(rows.find(row=>row.label==='Brunch')?.note??'',/13\/07\/2027/);
 assert.notEqual(rows.find(row=>row.label==='Fin de prestation')?.time,rows.find(row=>row.label==='Bar de nuit')?.time);
});

test('Les options masquées ne suppriment pas les horaires déjà saisis',()=>{
 const state=act(fixture(),{type:'edit',fields:{
  snackBarScheduled:'Oui',snackBarTime:'17:30',cocktailTwoSteps:'Oui',cocktailDrinks:'18:30',
  brunchInterview:'Oui',brunchTime:'11:00',brunchPlace:'Verrière',
 }});
 const hidden=act(state,{type:'edit',fields:{snackBarScheduled:'Non',cocktailTwoSteps:'Non',brunchInterview:'Non'}});
 const d=hidden.catering![0],v=d.values;
 assert.equal(v.snackBarTime,'17:30');assert.equal(v.cocktailDrinks,'18:30');assert.equal(v.brunchPlace,'Verrière');
 assert.ok(clientTimeline(v,{wedding:true,starter:true}).every(row=>!['snackBarTime','cocktailDrinks','brunchTime'].includes(row.id)));
 const restored=act(hidden,{type:'edit',fields:{snackBarScheduled:'Oui',cocktailTwoSteps:'Oui',brunchInterview:'Oui'}}).catering![0].values;
 assert.ok(['snackBarTime','cocktailDrinks','brunchTime'].every(id=>clientTimeline(restored,{wedding:true,starter:true}).some(row=>row.id===id)));
 const legacy={...fixture().catering![0].values,brunchTime:'11:00'};
 assert.ok(clientTimeline(legacy,{wedding:true,starter:true}).some(row=>row.id==='brunchTime'));
});

test('L’espace limite les animations par formule sans perdre un créneau déjà rempli',()=>{
 assert.throws(()=>act(fixture(),{type:'edit',fields:{stationName2:'Bar à sushis'}}),/nombre prévu par la formule/);
 const two=act(fixture(),{type:'edit',fields:{formula:'Symbiose',stationName2:'Bar à sushis',stationPlace2:'Jardin'}});
 assert.throws(()=>act(two,{type:'edit',fields:{stationName3:'Bar à mezzés'}}),/nombre prévu par la formule/);
 const three=act(two,{type:'edit',fields:{formula:'Infini',stationName3:'Bar à mezzés',stationTime3:'18:15'}});
 const restored=act(three,{type:'edit',fields:{formula:'Osmose'}}).catering![0];
 const rows=clientTimeline(restored.values,{wedding:true,starter:true});
 assert.match(rows.find(row=>row.id==='stationTime2')?.place??'',/Jardin.*Bar à sushis/);
 assert.equal(rows.find(row=>row.id==='stationTime3')?.when,'18:15');
});

test('Les champs du Book suivent le déroulé et les sélections courantes',()=>{
 const opts={wedding:true,starter:true,formula:'Symbiose'};
 const off=roadTimelineRows({brunchInterview:'Non',cocktailTwoSteps:'Non',snackBarScheduled:'Non'},opts);
 assert.deepEqual(off.find(row=>row.id==='brunchTime')?.fields,['brunchInterview']);
 assert.deepEqual(off.find(row=>row.id==='snackBarTime')?.fields,['snackBarScheduled']);
 assert.ok(!off.some(row=>row.id==='cocktailDrinks'));
 const on=roadTimelineRows({brunchInterview:'Oui',cocktailTwoSteps:'Oui',snackBarScheduled:'Oui'},opts);
 assert.deepEqual(on.find(row=>row.id==='brunchTime')?.fields,['brunchInterview','brunchDate','brunchTime','brunchTimeEnd','brunchPlace']);
 assert.ok(on.findIndex(row=>row.id==='cocktailDrinks')<on.findIndex(row=>row.id==='cocktail'));
 for(const expected of ['stationTime','stationTime2'])assert.ok(on.some(row=>row.id===expected));
 assert.ok(!on.some(row=>row.id==='stationTime3'));
 assert.equal(new Set(on.flatMap(row=>row.fields)).size,on.flatMap(row=>row.fields).length);
});

test('Le bar à goûter du menu partage le choix du Roadbook et conserve les saisies à la désactivation',()=>{
 const s=fixture();
 assert.throws(()=>act(s,{type:'edit',fields:{snackBarNotes:'Mini brioches'}},client),/Activez d’abord/);
 const enabled=act(s,{type:'edit',fields:{snackBarScheduled:'Oui',snackBarNotes:'Mini brioches'}},client);
 const timed=act(enabled,{type:'edit',fields:{snackBarTime:'17:45',snackBarPlace:'Salon'}},lead);
 const initial=timed.catering![0];
 const food=(d:typeof initial)=>buildClientInterview(d).sections.find(x=>x.title==='Boissons et restauration')!.rows;
 assert.ok(food(initial).some(x=>x.id==='snackBarNotes'&&x.value==='Mini brioches'));
 assert.ok(roadTimelineRows(initial.values,{wedding:true,starter:true}).find(row=>row.id==='snackBarTime')?.fields.includes('snackBarPlace'));
 const disabled=act(timed,{type:'edit',fields:{snackBarScheduled:'Non'}},client).catering![0];
 assert.ok(food(disabled).every(x=>!x.id?.startsWith('snackBar')));
 assert.equal(disabled.values.snackBarNotes,'Mini brioches');
 assert.equal(disabled.values.snackBarTime,'17:45');
 assert.ok(!clientTimeline(disabled.values,{wedding:true,starter:true}).some(x=>x.id==='snackBarTime'));
 const legacy={...initial,values:{date:'2027-07-12',snackBarTime:'18:00',snackBarNotes:'Brioches'}};
 assert.equal(food(legacy).find(x=>x.id==='snackBarScheduled')?.value,'Oui');
 assert.equal(food(legacy).find(x=>x.id==='snackBarNotes')?.value,'Brioches');
});
