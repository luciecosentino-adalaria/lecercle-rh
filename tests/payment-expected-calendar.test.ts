import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paymentOverviewCells,type PaymentState} from '../lib/dossier-payments';
import {expectedPaymentsIcs,outstandingPayments} from '../lib/payment-expected-calendar';
const today='2027-03-26';
const wedding='2027-05-22';
const makeRow=(id:string,title:string,payments:PaymentState,signed=true,event=wedding)=>({
 id,title,signed,quoteCents:payments.quoteCents,cells:paymentOverviewCells(payments,event,today,signed),
});
test('Le récap global retient les montants réellement attendus, sans paiements reçus ni devis non signés',()=>{
 const rows=[
  makeRow('signed','Camille & Alex',{signatureDate:'2027-02-08',quoteCents:10000,finalQuoteCents:12500,received:{signature:{}}}),
  makeRow('unsigned','Non signé',{quoteCents:10000,received:{}},false),
  makeRow('zero','Rien à payer',{signatureDate:'2027-02-08',quoteCents:0,received:{}}),
  makeRow('missing','Devis absent',{signatureDate:'2027-02-08',received:{}}),
  makeRow('undated','Date à renseigner',{quoteCents:10000,received:{}},true,''),
  makeRow('late-signature','Signature après J−60',{signatureDate:'2027-04-04',quoteCents:10000,received:{signature:{},j30:{}}}),
 ];
 const forecast=outstandingPayments(rows);
 assert.deepEqual(forecast.dated.map(x=>[x.id,x.date,x.amountCents]),[['j60','2027-03-23',4000],['j30','2027-04-22',5500]]);
 assert.equal(forecast.datedCents,9500);
 assert.equal(forecast.undatedCents,14000);
 assert.equal(forecast.missingQuotes,1);
 assert.equal(forecast.undated.length,4);
});
test('Le fichier iCal encode des journées entières et des UID stables sans champs financiers ni noms',()=>{
 const make=(eventDate:string)=>outstandingPayments([makeRow('α:abc','Camille & Alex',{signatureDate:'2027-02-01',quoteCents:20000,received:{signature:{},j60:{}}},true,eventDate)]).dated;
 const now=new Date('2027-01-01T10:00:00Z');
 const first=expectedPaymentsIcs(make(wedding),now);
 const next=expectedPaymentsIcs(make('2027-05-26'),now);
 assert.match(first,/BEGIN:VCALENDAR\r\nVERSION:2.0\r\n/);
 assert.match(first,/DTSTAMP:20270101T100000Z\r\nDTSTART;VALUE=DATE:20270422\r\n/);
 assert.match(next,/DTSTART;VALUE=DATE:20270426/);
 assert.match(first,/CLASS:PRIVATE\r\nTRANSP:TRANSPARENT/);
 assert.doesNotMatch(first,/Camille|Alex|6000|VALARM|ATTENDEE/);
 assert.equal(first.match(/^UID:.*$/m)?.[0],next.match(/^UID:.*$/m)?.[0]);
 assert.equal(first.split('\r\n').every(l=>Buffer.byteLength(l,'utf8')<=75),true);
 assert.equal(first.replace(/\r\n[ \t]/g,'').includes('Vue d’ensemble des paiements.'),true);
 assert.ok(first.endsWith('END:VCALENDAR\r\n'));
});
