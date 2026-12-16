import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {PDFDocument} from 'pdf-lib';
import {appendRoadbookPhoto,fetchBackupPhoto} from './roadbook-backup-photo.ts';
import {renderRoadbookBackup} from './roadbook-backup.ts';
const d={id:'synthetic',names:['Camille fictive','Noé fictif'],rev:9,status:'draft',values:{date:'2027-06-05',place:'Domaine fictif',adults:'40',formula:'Osmose',main:'Dorade entière',notes:'Tout le déroulé conservé.'}};
const at=new Date('2026-12-16T08:30:00Z');
// Génère une mire PNG synthétique ; aucune image de dossier n'est embarquée.
// Repli embarqué pour vérifier l'annexe là où Python/Pillow n'est pas installé.
const chart=spawnSync('python',['-c',`import sys
from PIL import Image,ImageDraw
i=Image.new("RGB",(800,500),"#284670")
d=ImageDraw.Draw(i);d.rectangle((30,30,770,470),outline="#ffe499",width=10)
d.rectangle((80,80,360,420),fill="#eb9c4a");d.ellipse((440,80,720,420),fill="#5da591")
i.save(sys.stdout.buffer,format="PNG")`]);
const data=chart.status===0?chart.stdout:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0c0AAAAASUVORK5CYII=','base64');
const photo={mime:'image/png',bytes:Uint8Array.from(data).buffer};
const extract=bytes=>spawnSync('pdftotext',['-','-'],{input:Buffer.from(bytes),encoding:'utf8'});

test('la photo privée se lit avec la session staff uniquement, sans lien client ni cache',async()=>{
 const x=await fetchBackupPhoto('dossier:essai',async(path,init)=>{
  assert.equal(path,'/api/traiteur/photo?dossier=dossier%3Aessai');
  assert.equal(init.credentials,'same-origin');assert.equal(init.cache,'no-store');assert.equal(init.headers,undefined);
  assert(init.signal instanceof AbortSignal);
  return new Response(data,{headers:{'Content-Type':'image/png'}});
 });
 assert.deepEqual(x,photo);
 assert.equal(await fetchBackupPhoto('synthetic',async()=>new Response(null,{status:204})),null);
 for(const status of [401,403,409,503])await assert.rejects(fetchBackupPhoto('synthetic',async()=>new Response(null,{status})),/indisponible/);
 await assert.rejects(fetchBackupPhoto('synthetic',async()=>{throw Error('offline')}),/offline/);
 await assert.rejects(fetchBackupPhoto('synthetic',async()=>new Response('invalid',{headers:{'Content-Type':'text/html'}})),/indisponible/);
});

test('le PDF sans photo reste inchangé et le PDF avec photo ajoute une annexe confidentielle',async()=>{
 const without=renderRoadbookBackup(d,{at}),withPhoto=await appendRoadbookPhoto(without,photo);
 assert.equal((await PDFDocument.load(withPhoto)).getPageCount(),(await PDFDocument.load(without)).getPageCount()+1);
 assert.match(Buffer.from(withPhoto).toString('latin1'),/\/Subtype \/Image/);
 const plain=extract(without),annex=extract(withPhoto);
 if(!plain.error){
  assert.equal(plain.status,0);assert.equal(annex.status,0,annex.stderr);
  assert(annex.stdout.startsWith(plain.stdout),'les pages Roadbook existantes doivent être conservées à l’identique');
  assert.doesNotMatch(plain.stdout,/Photo du dossier/);
  assert.match(annex.stdout,/Annexe · Photo du dossier[\s\S]*Usage interne · Ne pas diffuser/);
 }
 if(process.env.ROADBOOK_PHOTO_TEST_SAMPLE)writeFileSync(process.env.ROADBOOK_PHOTO_TEST_SAMPLE,Buffer.from(withPhoto));
});
