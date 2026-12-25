import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paymentOverviewCells,type PaymentState} from '../lib/dossier-payments';
import {outstandingPayments} from '../lib/payment-expected-calendar';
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
