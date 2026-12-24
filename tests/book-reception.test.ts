import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canonicalTableware,receptionWarnings,tableCounts,tablesSummary} from '../lib/book-reception.ts';
import {dossierFields} from '../lib/portal-fields';
import {dossierPhotoSlot} from '../lib/dossier-photo';
import {emptyProductionState,blankRoadbook} from '../lib/model';
import {applyPortal,view,type Actor,type PortalState} from '../lib/portal';
import {buildClientInterview,renderClientInterview} from '../lib/client-interview-pdf';
import {renderRoadbookBackup} from '../lib/roadbook-backup';
import {roadbookModelFields} from '../lib/roadbook-model-fields';

const admin:Actor={key:'staff',label:'Responsable fictif',staff:true,admin:true,siteAdmin:true};
const couple:Actor={key:'couple',label:'Client fictif',staff:false,admin:false,caseId:'d',slot:'a'};
const event={id:'event',name:'Mariage test',date:'2027-06-05',place:'Lieu fictif',guests:40,budget:0,lat:null,lng:null};
const state=():PortalState=>({...emptyProductionState(),events:[event],roadbooks:[blankRoadbook(event.id)],catering:[{
 id:'d',rev:1,names:['A','B'],occasion:'Mariage',values:{date:event.date,place:event.place,adults:'40',formula:'Osmose',welcome:'17:00',dinner:'20:00',tableware:'Assiettes prêtées',linen:'Nappes couleur sable',council:'2027-05-01'},linkedEventId:event.id,locks:[],status:'draft',signedAt:'2026-12-01',keys:{},events:[],proposals:[],accord:{}
}]});
const fields={tablewareChoices:'Location extérieure\nVintage',rectangularTableCount:'2',round160TableCount:'4',round180TableCount:'0',decor:'Bouquets blancs'};
test('Les choix et quantités se sauvegardent sans écraser les anciennes données du dossier',()=>{
 const ids=dossierFields(true,false).road.map(f=>f.id);
 assert.ok(tableCounts.every(([id])=>ids.includes(id)));
 assert.ok(ids.includes('tablewareChoices'));
 for(const retired of ['tableware','linen','council'])assert.ok(!ids.includes(retired),retired);
 const next=applyPortal(state(),{type:'edit',id:'d',rev:1,fields},couple).state;
 const d=view(next,couple).dossiers[0];
 assert.equal(d.values.tablewareChoices,'Vintage\nLocation extérieure');
 for(const [id,value] of Object.entries(fields).filter(([id])=>id!=='tablewareChoices'))assert.equal(d.values[id],value,id);
 for(const id of ['tableware','linen','council'])assert.equal(d.values[id],state().catering![0].values[id],id);
 assert.match(tablesSummary(d.values),/Ø 180 cm : 0/);
 assert.equal(canonicalTableware('Blanche\r\nVintage\nBlanche'),'Vintage\nBlanche');
 for(const bad of [{tablewareChoices:'Inconnue'},{round160TableCount:'-1'},{council:'2027-05-04'}])
  assert.throws(()=>applyPortal(state(),{type:'edit',id:'d',rev:1,fields:bad},couple),{status:400});
});
test('Les nouveaux choix rejoignent la transmission Équipe et les PDF, sans image ni ancien RDV côté client',async()=>{
 const edited=applyPortal(state(),{type:'edit',id:'d',rev:1,fields},admin).state;
 const d=view(edited,admin).dossiers[0];
 const model=roadbookModelFields(d,new Date('2026-12-23T12:00:00Z'));
 assert.match(String(model.m_vai),/Vintage, Location extérieure/);
 assert.match(String(model.m_deco),/Tables rondes Ø 160 cm : 4/);
 assert.equal(model.v_rdv,'');
 const recap=buildClientInterview(d);
 const reception=recap.sections[0].rows;
 assert.ok(reception.some(r=>r.id==='round180TableCount'&&r.value==='0'));
 assert.ok(reception.some(r=>r.id==='linen'&&r.value==='Nappes couleur sable'));
 assert.ok(!reception.some(r=>r.id==='council'||r.id?.includes('photo')));
 const pdf=await renderClientInterview(recap,new Date('2026-12-23T12:00:00Z'));
 assert.ok(pdf.length>100);
 const backup=new TextDecoder().decode(renderRoadbookBackup(d,{at:new Date('2026-12-23T12:00:00Z')}));
 assert.ok(backup.includes(Buffer.from('01/05/2027').toString('hex')),'Le RDV historique reste sauvegardé.');
 const approved=applyPortal(edited,{type:'approve',id:'d',rev:d.rev},couple).state;
 const sent=applyPortal(approved,{type:'go',id:'d',rev:d.rev+1,noProduction:true},admin).state;
 assert.match(sent.roadbooks[0].comments.vaisselle,/Vintage, Location extérieure/);
 assert.match(sent.roadbooks[0].comments.nappages,/Nappes couleur sable/);
 assert.match(sent.roadbooks[0].comments.nappages,/Tables rectangulaires : 2/);
});
test('Les photos sont séparées par usage ; le portrait ne devient pas partageable',()=>{
 const usages=[null,'inspiration-dessert','implantation-salle','inspiration-deco-table'];
 assert.equal(new Set(usages.map(usage=>dossierPhotoSlot(usage)?.table)).size,4);
 assert.equal(dossierPhotoSlot(null)?.sharedWithCouple,false);
 assert.equal(dossierPhotoSlot('inspiration-dessert')?.dessertOnly,true);
 for(const id of usages.slice(2)){
  assert.equal(dossierPhotoSlot(id)?.sharedWithCouple,true);
  assert.equal(dossierPhotoSlot(id)?.dessertOnly,false);
 }
 assert.equal(dossierPhotoSlot('invalid'),null);
 assert.match(receptionWarnings[0],/photophores.*nappe tachée de cire sera facturée 70 € TTC/);
 assert.match(receptionWarnings[1],/peut vous aider.*nous n’installons pas les créations faites maison/);
});
