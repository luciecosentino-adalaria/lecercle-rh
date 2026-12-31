import {test} from 'node:test';
import assert from 'node:assert/strict';
import {transportCost,normalizeTransport,bookPerformanceRows,performanceTotals,transportMap} from '../lib/book-performance';
import {initialState} from '../lib/model';
import {type PortalState} from '../lib/portal';
import {validBrochureSlot,whatsappBrochureLink,publicFrenchBrochure} from '../lib/book-share-documents';
const base={origin:'Labo',km:40,toll:3,rate:0.65,legs:4,destination:'new'};
test('Transport respects entered rates and number of vehicle legs, unknown not zero',()=>{assert.equal(transportCost(base),11600);assert.equal(transportCost({...base,toll:null}),undefined);assert.equal(transportCost({...base,toll:0}),10400);assert.throws(()=>normalizeTransport({...base,legs:1.5},'new'));assert.throws(()=>normalizeTransport(base,'old'));assert.match(transportMap(base,'Lieu','Adresse'),/destination=Adresse/)});
test('Performance uses current event date, linked venue, final quote, and marks stale estimate',()=>{
 const s={...initialState(),catering:[{id:'d1',names:['A','B'],values:{place:'Ancien lieu',date:'2027-01-01'},status:'draft',signedAt:'2026-10-10',linkedEventId:'e1'}]} as unknown as PortalState;
 const rows=bookPerformanceRows(s,[{dossier_id:'d1',version:1,payload:JSON.stringify({quoteCents:10000,finalQuoteCents:11000,received:{signature:{}}})}],[{id:'v1',name:'Nouveau lieu',address:'Rue 1'}],{d1:'v1'},[{dossier_id:'d1',version:2,payload:JSON.stringify(base)}]);
 assert.equal(rows[0].date,s.events[0].date);assert.equal(rows[0].place,'Nouveau lieu');assert.equal(rows[0].quoteCents,11000);assert.equal(rows[0].receivedCents,3000);assert.equal(rows[0].stale,true);assert.equal(rows[0].transportCents,undefined);assert.equal(performanceTotals(rows).transport.known,0);
});
test('Documents catalogue accepts only known PDF slots, shares public URL and no private URL by default',()=>{assert.equal(validBrochureSlot('traiteur-en'),true);assert.equal(validBrochureSlot('../private'),false);assert.match(decodeURIComponent(whatsappBrochureLink(publicFrenchBrochure)),/lecercle-project.com/);assert.doesNotMatch(whatsappBrochureLink(),/api%2Ftraiteur/) });
