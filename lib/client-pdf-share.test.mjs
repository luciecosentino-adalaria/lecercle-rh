import assert from 'node:assert/strict';
import {test} from 'node:test';
import {canShareClientPdf,shareClientPdf,whatsappRecapLink} from './client-pdf-share.ts';
const file=new File(['%PDF-fictif'],'Entretien-fictif.pdf',{type:'application/pdf'});
test('le partage transmet le PDF et aucun lien, destinataire ou donnée de dossier',async()=>{
 const calls=[];
 const nav={canShare:data=>{calls.push(data);return true},share:async data=>{calls.push(data)}};
 assert.equal(await shareClientPdf(nav,file),'handed-off');
 assert.deepEqual(calls,[{files:[file]},{files:[file]}]);
});
test('les annulations et incompatibilités ne sont jamais traitées comme un envoi',async()=>{
 assert.equal(canShareClientPdf({},file),false);
 assert.equal(await shareClientPdf({canShare:()=>false,share:()=>{throw new Error('inaccessible')}},file),'unavailable');
 assert.equal(await shareClientPdf({canShare:()=>true,share:async()=>{throw new DOMException('Fermer','AbortError')}},file),'cancelled');
 assert.equal(await shareClientPdf({canShare:()=>true,share:async()=>{throw new DOMException('Refus','NotAllowedError')}},file),'unavailable');
 const url=new URL(whatsappRecapLink());
 assert.equal(url.origin,'https://wa.me');
 assert.equal(url.pathname,'/');
 assert.deepEqual([...url.searchParams.keys()],['text']);
 assert.doesNotMatch(url.searchParams.get('text'),/\.pdf|https:|fictif/);
});
