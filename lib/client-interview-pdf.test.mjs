import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PDFDocument} from 'pdf-lib';
import {spawnSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {buildClientInterview,renderClientInterview,clientInterviewFilename} from './client-interview-pdf.ts';
const d={names:['Léa','Noé Fictif'],serviceNote:'INTERNE-SEULEMENT',photo:'PHOTO-PRIVEE',payments:'PAIEMENTS-SECRET',displayTitle:'ADMIN-ONLY',contracts:['CONTRAT-SECRET'],access:{a:'JETON-SECRET'},guestSource:{total:90,label:'SOURCE-SECRET'},values:{date:'2027-08-21',place:'Domaine fictif',adults:'90',children:'0',providers:'0',welcome:'17:00',photo:'18:00',photoLocation:'Domaine fictif',ceremony:'16:00',secularOnSite:'Oui',dinner:'20:30',starterTime:'20:45',mainTime:'21:30',cheeseTime:'22:30',formula:'Osmose',dessert:'Wedding cake citron',part0:'110',part1:'110',part3:'90',notes:'Lieu des photos à confirmer.',internalNote:'CACHE-FIELD',teamArrival:'EQUIPE-SECRET',weird:'INCONNU-SECRET'}};
test('le récap est limité aux champs client et applique l’ordre du roadbook',()=>{
 const recap=buildClientInterview(d),result=JSON.stringify(recap);
 assert.ok(recap.sections[1].rows.findIndex(x=>x.label==='Accueil des invités')<recap.sections[1].rows.findIndex(x=>x.label==='Photos'));
 assert.ok(recap.sections[1].rows.some(x=>x.label==='Cérémonie laïque'&&x.value.includes('16 h 00')));
 assert.deepEqual(recap.extras.map(x=>x.value),['+20 (110 au total)','+20 (110 au total)']);
 assert.doesNotMatch(result,/SECRET|INTERNE-SEULEMENT|PHOTO-PRIVEE|ADMIN-ONLY|CACHE-FIELD/);
 assert.equal(clientInterviewFilename(recap),'Recapitulatif-entretien-Lea-Noe-Fictif-2027-08-21.pdf');
});
test('le PDF statique contient les choix enregistrés et sait paginer les longues remarques',async()=>{
 const recap=buildClientInterview({...d,values:{...d.values,notes:'Consigne partagée '.repeat(60)+' Dernière précision.'}});
 const b=await renderClientInterview(recap,new Date('2026-12-16T10:00:00Z')),doc=await PDFDocument.load(b);
 assert.equal(doc.catalog.getAcroForm(),undefined);
 assert.ok(doc.getPageCount()>1);
 const result=spawnSync('pdftotext',['-layout','-','-'],{input:Buffer.from(b),encoding:'utf8'});
 assert.equal(result.status,0);
 assert.match(result.stdout,/Wedding cake citron/);
 assert.match(result.stdout,/Dernière\s+précision/);
 assert.match(result.stdout,/21\/08\/2027/);
 assert.doesNotMatch(result.stdout,/SECRET|INTERNE-SEULEMENT|PHOTO-PRIVEE|ADMIN-ONLY|CACHE-FIELD/);
 if(process.env.CLIENT_INTERVIEW_PROOF)await writeFile(process.env.CLIENT_INTERVIEW_PROOF,b);
});
