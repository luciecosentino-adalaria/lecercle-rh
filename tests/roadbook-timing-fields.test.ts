import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dossierFields,starterPlanned} from '../lib/portal-fields';
import {emptyProductionState,blankRoadbook} from '../lib/model';
import {applyPortal,view,type Actor,type PortalState} from '../lib/portal';
import {renderRoadbookBackup} from '../lib/roadbook-backup';
const admin:Actor={key:'admin',label:'Responsable test',staff:true,admin:true,siteAdmin:true};
const e={id:'event',name:'Mariage test',date:'2027-06-05',place:'Lieu fictif',guests:40,budget:0,lat:null,lng:null};
const state=(formula:string):PortalState=>({...emptyProductionState(),events:[e],roadbooks:[blankRoadbook(e.id)],catering:[{
 id:'d',rev:1,names:['A','B'],occasion:'Mariage',values:{date:e.date,place:e.place,adults:'40',formula,welcome:'17:00',dinner:'20:00',notes:'Notes déjà saisies'},linkedEventId:e.id,locks:['date','place','formula'],status:'draft',signedAt:'2026-12-01',approvedAt:'2026-12-02',keys:{},events:[],proposals:[],accord:{}
}]});
const fields={photographer:'Camille Photo',photoLocation:'Le jardin',photo:'18:15',starterTime:'20:30',mainTime:'22:00',cheeseTime:'23:00',mairiePlace:'Mairie centrale',ceremonyPlace:'Terrasse',secularOnSite:'Oui'};
test('Les formules avec entrée sont distinguées d’une mise en bouche et du brunch',()=>{
 for(const formula of ['Osmose','Fusion','Flora','Eden','Menu Vitalité'])assert.equal(starterPlanned({formula}),true,formula);
 for(const formula of ['Symbiose','Gaïa','Brasero Starter','Brunch Party','Sur mesure'])assert.equal(starterPlanned({formula}),false,formula);
 assert.equal(starterPlanned({formula:'Sur mesure',starter:'Tomate'}),true);
 assert.equal(starterPlanned({formula:'À définir'},'Fusion'),true);
});
test('Les informations photos et l’heure de l’entrée sont enregistrées et transmises à Équipe au GO',()=>{
 const next=applyPortal(state('Osmose'),{type:'edit',id:'d',rev:1,fields},admin).state;
 const d=view(next,admin).dossiers[0];
 for(const [k,v] of Object.entries(fields))assert.equal(d.values[k],v);
 const approved=applyPortal(next,{type:'approve',id:'d',rev:d.rev},{key:'client',label:'Client test',staff:false,admin:false,caseId:'d',slot:'a'}).state;
 const restored=applyPortal(approved,{type:'go',id:'d',rev:d.rev+1,noProduction:true},admin).state;
 assert.equal(restored.roadbooks[0].comments.photographer,'Camille Photo');
 assert.equal(restored.roadbooks[0].comments.photoLocation,'Le jardin');
 assert.equal(restored.roadbooks[0].comments.mairiePlace,'Mairie centrale');
 assert.match(restored.roadbooks[0].comments.ceremonyPlace,/laïque.*Terrasse/);
 assert.equal(restored.roadbooks[0].timeline.find(x=>x.label==='Entrée')?.time,'20:30');
 assert.equal(restored.roadbooks[0].timeline.find(x=>x.label==='Plat')?.time,'22:00');
 assert.equal(restored.roadbooks[0].timeline.find(x=>x.label==='Fromage')?.time,'23:00');
 assert.match(restored.roadbooks[0].comments.autres,/^Notes déjà saisies/);
});
test('Le PDF de secours reprend les trois nouvelles informations quand elles sont pertinentes',()=>{
 const next=applyPortal(state('Fusion'),{type:'edit',id:'d',rev:1,fields},admin).state;
 const d=view(next,admin).dossiers[0];
 const pdf=new TextDecoder().decode(renderRoadbookBackup(d,{at:new Date('2026-12-16T08:00:00Z')}));
 for(const value of ['Camille Photo','Le jardin','20:30','22:00','23:00','Mairie centrale','Terrasse'])assert.ok(pdf.includes(Buffer.from(value).toString('hex')),value);
});
test('L’heure de l’entrée est refusée sans entrée et acceptée avec une entrée sur mesure',()=>{
 assert.throws(()=>applyPortal(state('Gaïa'),{type:'edit',id:'d',rev:1,fields:{starterTime:'20:30'}},admin),{status:400});
 const next=applyPortal(state('Sur mesure'),{type:'edit',id:'d',rev:1,fields:{starterTime:'20:30',starter:'Tomate'}},admin).state;
 assert.equal(next.catering?.[0].values.starterTime,'20:30');
 assert.throws(()=>applyPortal(state('Osmose'),{type:'edit',id:'d',rev:1,fields:{starterTime:'25:00'}},admin),{status:400});
});

test('Les champs cérémonie sont réservés au format mariage et la case est validée',()=>{
 const ids=dossierFields(false,false).road.map(x=>x.id);
 assert.ok(!ids.includes('mairiePlace')&&!ids.includes('ceremonyPlace')&&!ids.includes('secularOnSite'));
 assert.throws(()=>applyPortal(state('Osmose'),{type:'edit',id:'d',rev:1,fields:{secularOnSite:'Peut-être'}},admin),{status:400});
 const initial=applyPortal(state('Osmose'),{type:'edit',id:'d',rev:1,fields:{secularOnSite:'Oui'}},admin).state;
 const next=applyPortal(initial,{type:'edit',id:'d',rev:2,fields:{secularOnSite:''}},admin).state;
 assert.equal(next.catering?.[0].values.secularOnSite,'');
});
