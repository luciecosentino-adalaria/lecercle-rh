import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
import {spawnSync} from 'node:child_process';
registerHooks({resolve(s,c,n){if(c.parentURL?.includes('/lib/') && ['./model','./portal-fields','./contrat'].includes(s))return n(s+'.ts',c);return n(s,c);}});
const {initialState}=await import('./model.ts');
const {view,applyPortal}=await import('./portal.ts');
const {backupFileName,confirmedBackup,mayBackup,renderRoadbookBackup}=await import('./roadbook-backup.ts');
const at=new Date('2026-12-16T08:00:00Z');
const d={id:'test',rev:1,names:['Héloïse','André'],values:{date:'2027-01-19',place:'Château fictif',adults:'50',children:'13',providers:'2',part1:'65',formula:'Osmose',main:'Dorade',bites:'Mini pissaladière\nCroissant au saumon'},locks:[],status:'draft',keys:{},events:[],proposals:[],accord:{},ownerId:'leader'};
const s={...initialState(),catering:[d]};
const leader={key:'leader',label:'Leader',admin:false,leader:true,staff:true};
const admin={key:'admin',label:'Responsable',siteAdmin:true,admin:true,staff:true};
test('seuls le leader du dossier et les administrateurs autorisés peuvent sauvegarder',()=>{
 assert(mayBackup(view(s,leader).dossiers[0],'team'));
 assert(mayBackup(view(s,admin).dossiers[0],'admin'));
 assert(!mayBackup(view(s,{...leader,key:'ailleurs'}).dossiers[0],'team'));
 assert(!mayBackup(view(s,{...leader,leader:false}).dossiers[0],'team'));
 assert(!mayBackup(view(s,{key:'test:a',caseId:'test',slot:'a',staff:false,admin:false,label:'Héloïse'}).dossiers[0],'client'));
 assert(!mayBackup({...d,editable:true,status:'archived'},'admin'));
});
test('les modifications passent par le serveur, et seul le résultat confirmé sert de copie sauvegardée',async()=>{
 const edits={main:'  Filet de dorade, sauce vierge  '};
 const local=view(s,leader).dossiers[0];
 const canonical=await confirmedBackup(local,edits,()=>assert.fail('GET inattendu'),async()=>{
  const changed=applyPortal(s,{id:d.id,rev:d.rev,type:'edit',fields:edits},leader);
  return view(changed.state,leader).dossiers[0];
 });
 assert.equal(canonical.values.main,'Filet de dorade, sauce vierge');
 assert.equal(canonical.rev,2);
 assert.equal(await confirmedBackup(local,{},async()=>canonical,()=>assert.fail('Pas d’écriture si aucune modification')),canonical);
 await assert.rejects(confirmedBackup(local,edits,()=>assert.fail(),async()=>local),/confirmée/);
 await assert.rejects(confirmedBackup(local,edits,()=>assert.fail(),async()=>({...canonical,id:'autre'})),/confirmée/);
 await assert.rejects(confirmedBackup(local,edits,()=>assert.fail(),async()=>{throw Error('Conflit de révision')}),/Conflit/);
});
test('les deux téléchargements sont de vrais PDF, distincts et datés, sans données hors périmètre',()=>{
 const snapshot={...d,values:{...d.values,notes:'Rendez-vous · été. '.repeat(60)+'Fin des notes.',token:'SECRET_A_NE_PAS_INCLURE'},contracts:[{price:'SECRET'}]};
 const good=Buffer.from(renderRoadbookBackup(snapshot,{at}));
 const local=Buffer.from(renderRoadbookBackup({...snapshot,values:{...snapshot.values,main:'Plat saisi localement'}},{at,local:true}));
 for(const pdf of [good,local]){
  assert.equal(pdf.subarray(0,8).toString(),'%PDF-1.4');
  assert.match(pdf.toString(),/\/Count [2-9]/);
 }
 assert.notDeepEqual(good,local);
 assert.equal(backupFileName(d,at,false),'Héloïse et André - prestation 2027-01-19 - sauvegarde 2026-12-16_09-00-00.pdf');
 assert.match(backupFileName(d,at,true),/non-enregistree\.pdf$/);
 const rendered=spawnSync('pdftotext',['-','-'],{input:good,encoding:'utf8'});
 if(rendered.error?.code==='ENOENT')return;
 assert.equal(rendered.status,0,rendered.stderr);
 assert.match(rendered.stdout,/Copie de la version enregistrée/);
 assert.match(rendered.stdout,/Héloïse & André/);
 assert.match(rendered.stdout,/19\/01\/2027/);
 assert.match(rendered.stdout,/Fin des notes/);
 assert.match(rendered.stdout,/Prestataires à table\s+2/);
 assert.match(rendered.stdout,/Mini pissaladière/);
 assert.doesNotMatch(rendered.stdout,/SECRET|NON ENREGISTRÉE/);
 const exported=spawnSync('pdftotext',['-','-'],{input:local,encoding:'utf8'});
 assert.equal(exported.status,0,exported.stderr);
 assert.match(exported.stdout,/NON ENREGISTRÉE SUR LE SITE[\s\S]*Plat saisi localement/);
 assert.doesNotMatch(exported.stdout,/Copie de la version enregistrée|SECRET/);
});

test('le nom portable ne confond pas la date de prestation et le jour de sauvegarde à Paris',()=>{
 const night=new Date('2027-07-14T22:30:15Z');
 const file=backupFileName({...d,names:[' A/B:*? ','Élodie\\Martin'],title:'Libellé interne',values:{date:'2027-07-20'}},night,true);
 assert.equal(file,'A B et Élodie Martin - prestation 2027-07-20 - sauvegarde 2027-07-15_00-30-15 - non-enregistree.pdf');
 assert.equal(backupFileName({...d,names:['',''],title:'Dégustation',values:{date:'2027-02-31'}},at,false),'Dégustation - prestation date à préciser - sauvegarde 2026-12-16_09-00-00.pdf');
 assert.ok(Buffer.byteLength(backupFileName({...d,names:['é'.repeat(80),'漢'.repeat(80)]},at,true))<=255);
});
