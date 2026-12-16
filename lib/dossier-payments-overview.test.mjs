import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentSchedule,paymentTraffic} from './dossier-payments.ts';

test('le tableau distingue reçu, délai, proximité, aujourd’hui et retard',()=>{
 const state={signatureDate:'2026-11-20',received:{signature:{date:'2026-11-20'}}};
 const event='2027-02-20';
 const color=(id,today)=>paymentTraffic(paymentSchedule(state,event,today).find(row=>row.id===id),today).tone;
 assert.equal(color('signature','2026-12-22'),'green');
 assert.equal(color('j60','2026-12-14'),'green');
 assert.equal(color('j60','2026-12-15'),'orange');
 assert.equal(color('j60','2026-12-22'),'orange');
 assert.equal(color('j60','2026-12-23'),'red');
 assert.equal(color('j30','2026-12-23'),'green');
});
test('une date de signature manquante ou postérieure à une échéance ne déclenche pas de faux retard',()=>{
 const today='2027-01-02';
 for(const value of [{received:{}},{signatureDate:'2026-12-25',received:{}}]){
  const urgent=paymentSchedule(value,'2027-02-20',today).find(row=>row.id==='j60');
  assert.equal(paymentTraffic(urgent,today).tone,'gray');
 }
});
