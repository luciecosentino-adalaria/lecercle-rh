import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calendarEntries,monthDays,shiftMonth} from '../lib/prestation-calendar';
import {applyPortal,view,type Actor,type Dossier,type PortalState} from '../lib/portal';
import {emptyProductionState,normalizeState,serializeState} from '../lib/model';

const admin:Actor={key:'manager',label:'Responsable test',staff:true,admin:true,siteAdmin:true};
const leader:Actor={key:'leader',label:'Leader test',staff:true,admin:false,leader:true};
const other={...leader,key:'other'};
const client:Actor={key:'client',label:'Client test',staff:false,admin:false,caseId:'draft',slot:'a'};
const fixture=():PortalState=>({...emptyProductionState(),catering:[{
 id:'draft',rev:2,ownerId:'leader',status:'draft',signedAt:'2026-12-01T10:00:00Z',names:['A','B'],
 values:{date:'2027-01-02',place:'Lieu test',formula:'À définir'},locks:['date','place','formula'],keys:{},events:[],proposals:[],accord:{}
}]});
const rename={id:'draft',rev:2,type:'rename',title:'  Réception au jardin  '};

test('Décembre → janvier garde la bonne année, le mois commence le bon jour',()=>{
 assert.equal(shiftMonth('2026-12',1),'2027-01');
 assert.equal(shiftMonth('2027-01',-1),'2026-12');
 assert.deepEqual(monthDays('2027-01').slice(0,7),[null,null,null,null,'2027-01-01','2027-01-02','2027-01-03']);
 assert.equal(monthDays('2028-02').filter(Boolean).length,29);
});
test('Une prestation multijours figure à chaque date, sans doublon',()=>{
 const rows=calendarEntries([{id:'a',title:'Mariage',dates:['2026-12-31','2027-01-01','2027-01-01','2027-01-02']},{id:'b',title:'Option',dates:['2027-01-02'],option:true}], '2027-01');
 assert.deepEqual([...rows].map(([d,x])=>[d,x.map(r=>r.id)]),[['2027-01-01',['a']],['2027-01-02',['a','b']]]);
});
test('Le responsable ou le leader désigné renomme sans changer l’événement ni les contacts',()=>{
 for(const a of [leader,admin]){
  const s=fixture();
  const next=applyPortal(s,rename,a).state;
  const d=next.catering![0];
  assert.equal(d.displayTitle,'Réception au jardin');
  assert.equal(d.rev,3);
  assert.match(d.events[0].text,/Dossier renommé/);
  const {displayTitle,rev,events,...unchanged}=d;
  const {rev:oldRev,events:oldEvents,...old}=s.catering![0];
  assert.deepEqual(unchanged,old);
  assert.deepEqual(next.events,s.events);
  const restored=normalizeState(JSON.parse(serializeState(next))) as PortalState;
  assert.equal(view(restored,a).dossiers[0].displayTitle,displayTitle);
  assert.equal(view(restored,client).dossiers[0].displayTitle,undefined);
 }
});
test('Le client et le leader non attribué ne peuvent pas renommer',()=>{
 for(const a of [client,other])assert.throws(()=>applyPortal(fixture(),rename,a),{status:403});
});
test('Un renommage périmé, vide, multiligne ou sur un dossier finalisé est refusé',()=>{
 assert.throws(()=>applyPortal(fixture(),{...rename,rev:1},admin),{status:409});
 for(const title of ['  ','ligne\nsuivante','x'.repeat(121)])assert.throws(()=>applyPortal(fixture(),{...rename,title},admin),{status:400});
 const s=fixture();s.catering![0].status='confirmed';
 assert.throws(()=>applyPortal(s,rename,admin),{status:403});
});
