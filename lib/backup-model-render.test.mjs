import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {PDFDocument} from 'pdf-lib';
import {spawnSync} from 'node:child_process';
import {backupTemplateIndex} from './backup-template-index.ts';
import {backupTemplateKey} from './backup-template-key.ts';
import {renderBackupModel} from './backup-model-render.ts';
import {clientTimeline} from './client-roadbook-recap.ts';
import {renderRoadbookBackup} from './roadbook-backup.ts';
import {boundedBackupPack,backupPackSha256} from './backup-template-server.ts';
const d={id:'test',rev:9,status:'draft',names:['Camille fictive','Noé fictif'],serviceNote:'Note strictement équipe : porte de service.',values:{date:'2027-06-05',place:'Domaine fictif',adults:'40',children:'3',providers:'2',mairiePlace:'Mairie centrale',ceremonyPlace:'Terrasse',photoLocation:'Jardin',photographer:'Camille Photo',secularOnSite:'Oui',photosOnSite:'Oui',welcome:'17:00',welcomePlace:'Jardin',cocktail:'18:30',cocktailPlace:'Cour',dinner:'20:15',dinnerPlace:'Orangerie',starterTime:'20:40',mainTime:'21:30',cheeseTime:'22:30',formula:'Osmose',soft:'Citronnade',bites:'Mini pissaladière',starter:'Tartare de truite, citron caviar',main:'Dorade entière',notes:'Tout le déroulé conservé.'}},at=new Date('2026-12-16T08:30:00Z');
const p=process.env.LE_CERCLE_PDF_TEST_PACK;
const pack=await (p?readFile(p):Promise.resolve(undefined));
const archive=pack?gunzipSync(pack):undefined;
const bytes=k=>{const [start,len]=backupTemplateIndex[k];return Uint8Array.from(archive.subarray(start,start+len)).buffer};
const getPDF=async (k,s,kind,local=false)=>renderBackupModel(bytes(k),s,{at,kind,local});
const extract=b=>spawnSync('pdftotext',['-','-'],{input:Buffer.from(b),encoding:'utf8'}).stdout||'';
test('lieux et ordre du récapitulatif : accueil avant photos sur site uniquement',()=>{
 const ids=v=>clientTimeline(v,{wedding:true,starter:true}).map(x=>x.id);
 assert.ok(ids(d.values).indexOf('welcome')<ids(d.values).indexOf('photo'));
 const elsewhere={...d.values,photoLocation:'Mairie centrale',photosOnSite:''};
 assert.ok(ids(elsewhere).indexOf('photo')<ids(elsewhere).indexOf('welcome'));
 const atVenue={...d.values,photoLocation:'Domaine fictif',photosOnSite:''};
 assert.ok(ids(atVenue).indexOf('welcome')<ids(atVenue).indexOf('photo'));
 assert.equal(clientTimeline(d.values,{wedding:true,starter:true}).find(x=>x.id==='dinner').place,'Orangerie');
});
test('le modèle v3 est rempli dans ses propres champs et reste modifiable',{skip:!pack},async()=>{
 const b=await getPDF('roadbook',d,'roadbook');
 const doc=await PDFDocument.load(b);
 assert.equal(doc.getPageCount(),5);
 const f=doc.getForm();
 for(const [key,value] of Object.entries({m_prenoms:'Camille fictive et Noé fictif',m_date:'05/06/2027',t_00_n:'Mairie centrale',t_03_n:'Terrasse',t_02_n:'Jardin',t_05_n:'Cour',t_09_n:'Orangerie',t_11_h:'21:30',t_12_h:'22:30',t_photographe:'Camille Photo',t_notes:d.values.notes}))assert.equal(f.getTextField(key).getText(),value,key);
 const laique=f.getCheckBox('t_ceremonie_laique_sur_site');
 assert.ok(laique.isChecked());
 const box= laique.acroField.getWidgets()[0].getRectangle();
 const hour=f.getTextField('t_03_h').acroField.getWidgets()[0].getRectangle();
 assert.ok(box.y>=hour.y&&box.y+box.height<=hour.y+hour.height);
 assert.ok(box.x+box.width<hour.x);
 const timeline=spawnSync('pdftotext',['-layout','-f','3','-l','3','-','-'],{input:Buffer.from(b),encoding:'utf8'}).stdout||'';
 assert.match(timeline,/Cérémonie[^\n]*Laïque sur le lieu de réception/);
 assert.equal(timeline.match(/Laïque sur le lieu de réception/g)?.length,1);
 assert.equal(f.getTextField('v_date_couple').getText()||'','');
 const parsed=extract(b);
 assert.match(parsed,/Note de service interne/);assert.match(parsed,/porte de service/);
 assert.doesNotMatch(parsed,/NON ENREGISTRÉE SUR LE SITE/);
 if(process.env.LE_CERCLE_PDF_PROOF){const out=process.env.LE_CERCLE_PDF_PROOF;await mkdir(out,{recursive:true});await writeFile(out+'/roadbook.pdf',b)}
});
test('les 16 formulaires véritables conservent leurs champs et n’inventent ni quantité ni signature',{skip:!pack},async()=>{
 const labels=['Osmose','Symbiose','Fusion','Infini','Flora','Gaïa','Eden','Brasero Starter','Brasero Premium','Brasero Haut de gamme','Welcome Party','Bars à Food','Brunch Banquet','Brunch Party','Brunch Banquet + Party','Plateau Grazing'];
 for(const formula of labels){
  const key=backupTemplateKey('culinary',formula);
  const b=await getPDF(key,{...d,values:{...d.values,formula}},'culinary');
  const f=(await PDFDocument.load(b)).getForm();
  assert.equal(f.getTextField('maries').getText(),'Camille fictive et Noé fictif');
  assert.equal(f.getTextField('total').getText(),'45');
  assert.equal(f.getTextField('devis_final').getText()||'','');
  assert.equal(f.getTextField('date_nom_marie_1').getText()||'','');
  assert.equal(f.getTextField('qte_001').getText()||'','');
  assert.doesNotMatch(extract(b),/porte de service/);
  if(formula==='Osmose'){
   assert.ok(f.getCheckBox('choix_012').isChecked()||f.getFields().some(x=>x.isChecked?.()));
   assert.match(extract(b),/Dorade entière/);
   if(process.env.LE_CERCLE_PDF_PROOF)await writeFile(process.env.LE_CERCLE_PDF_PROOF+'/osmose.pdf',b);
  }
 }
});
test('copie locale et débordements préservés, et pack non approuvé rejeté',{skip:!pack},async()=>{
 const long='Un détail important. '.repeat(60)+'Fin des consignes.';
 const b=await getPDF('roadbook',{...d,serviceNote:undefined,values:{...d.values,notes:long}},'roadbook',true);
 assert.match(extract(b),/NON ENREGISTRÉE SUR LE SITE/);
 assert.match(extract(b),/Fin\s+des\s+consignes\./);
 const req=x=>new Request('https://example.test',{method:'PUT',headers:{'Content-Type':'application/gzip'},body:x});
 assert.equal((await boundedBackupPack(req(pack)))?.byteLength,pack.byteLength);
 const wrong=Buffer.from(pack);wrong[10]^=1;
 assert.equal(await boundedBackupPack(req(wrong)),undefined);
 assert.match(backupPackSha256,/^[a-f0-9]{64}$/);
});
test('les formules sans plaquette dédiée utilisent une fiche modifiable distincte',async()=>{
 const b=await renderBackupModel(undefined,{...d,values:{...d.values,formula:'Menu Vitalité'}},{at,kind:'culinary'});
 const f=(await PDFDocument.load(b)).getForm();
 assert.equal(f.getTextField('main').getText(),'Dorade entière');
 assert.match(extract(b),/Menu Vitalité/);
});
test('le stockage des modèles dans D1 est isolé et idempotent',{skip:!pack||!process.env.LE_CERCLE_D1_TEST},async()=>{
 const {Miniflare}=await import('miniflare');
 const {installBackupPack,blankBackupTemplate}=await import('./backup-template-server.ts');
 const mf=new Miniflare({modules:true,script:'export default {fetch:()=>new Response("Test")}',d1Databases:{DB:'test-templates'}});
 try{
  const db=await mf.getD1Database('DB');
  assert.equal(await blankBackupTemplate(db,'roadbook'),undefined);
  await installBackupPack(db,Uint8Array.from(pack).buffer);
  assert.deepEqual(new Uint8Array(await blankBackupTemplate(db,'roadbook')),new Uint8Array(bytes('roadbook')));
  await installBackupPack(db,Uint8Array.from(pack).buffer);
  const c=await db.prepare('SELECT COUNT(*) AS count FROM catering_pdf_templates').first();
  assert.equal(c.count,1);
 }finally{await mf.dispose()}
});

test('les suppléments sont lisibles sur la première page des PDF de sauvegarde',{skip:!pack},async()=>{
 const snapshot={...d,values:{...d.values,part0:'110',part1:'110',part2:'110',part3:'90'}};
 const first=b=>spawnSync('pdftotext',['-f','1','-l','1','-','-'],{input:Buffer.from(b),encoding:'utf8'}).stdout||'';
 const road=await getPDF('roadbook',snapshot,'roadbook');
 const culinary=await getPDF('osmose',snapshot,'culinary');
 const generic=await renderBackupModel(undefined,{...snapshot,values:{...snapshot.values,formula:'Sur mesure'}},{at,kind:'culinary'});
 for(const result of [road,culinary,generic,renderRoadbookBackup(snapshot,{at})]){
  const content=first(result);
  assert.match(content,/Convives supplémentaires/);
  assert.match(content,/Accueil \+20/);assert.match(content,/Cocktail \+20/);assert.match(content,/Animation \+20/);
  assert.doesNotMatch(content,/\+60/);
 }
 const layout=spawnSync('pdftotext',['-layout','-f','1','-l','1','-','-'],{input:Buffer.from(road),encoding:'utf8'}).stdout||'';
 const totalRow=layout.indexOf('Total convives'), bannerRow=layout.indexOf('Convives supplémentaires'), serviceRow=layout.indexOf('Prestations prévues');
 assert.ok(totalRow>=0&&bannerRow>totalRow&&serviceRow>bannerRow,'le bandeau est sous les effectifs et avant les prestations prévues');
 assert.equal(layout.match(/Convives supplémentaires/g)?.length,1);
 const current=await PDFDocument.load(road);
 assert.equal(current.getForm().getTextField('m_total').getText(),'45');
 assert.doesNotMatch(first(await getPDF('roadbook',d,'roadbook')),/Convives supplémentaires/);
 if(process.env.LE_CERCLE_PDF_PROOF){const out=process.env.LE_CERCLE_PDF_PROOF;await mkdir(out,{recursive:true});await writeFile(out+'/suppl-roadbook.pdf',road);await writeFile(out+'/suppl-osmose.pdf',culinary);await writeFile(out+'/suppl-generique.pdf',generic)}
});
