import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PDFDocument} from 'pdf-lib';
import {buildReceptionMenu,receptionMenuAvailable,receptionMenuFilename} from '../lib/reception-menu.ts';
import {renderReceptionMenu} from '../lib/reception-menu-pdf.ts';

const d={names:['Émilie','Noé Fictifs'],occasion:'Mariage',approvedAt:'2026-12-22',values:{
 date:'2027-07-18',formula:'Symbiose',
 bites:'Mini pissaladière',extraBites:'À exclure si désactivé',
 optionalStarter:'Tartare de truite, citron caviar',starterOptionEnabled:'Oui',
 amuseOptionEnabled:'Oui',optionalAmuse:'Raviole du moment',main:'Assortiment de ravioles maison',
 sides:'Légumes rôtis',dessert:'Wedding cake',dessertFlavour:'Vanille et fruits rouges',
 notes:'Note interne test',diet:'Restriction nominative fictive',adults:'140',providers:'25',
 childMenus:'3–9 ans · Burger-frites × 3',nightBarNotes:'Secret de logistique',
}};
test('le menu ne contient que les choix invités, sans quantités, données internes ni options dormantes',async()=>{
 const menu=buildReceptionMenu(d);
 assert.deepEqual(menu.sections.map(s=>s.title),['Cocktail','Mise en bouche','Entrée','Plat','Dessert']);
 const json=JSON.stringify(menu);
 assert.match(json,/Raviole du moment/);assert.match(json,/Vanille et fruits rouges/);
 assert.doesNotMatch(json,/Restriction|Note interne|À exclure|140|Burger|Secret/);
 assert.equal(receptionMenuFilename(menu),'Menu-Emilie-Noe-Fictifs-2027-07-18.pdf');
 const pdf=await PDFDocument.load(await renderReceptionMenu(menu));
 assert.equal(pdf.getPageCount(),1);
 assert.equal(pdf.getForm().getFields().length,0);
 assert.ok(receptionMenuAvailable(d));
 for(const flags of [{approvedAt:''},{reopened:true},{tasting:true},{occasion:'Entreprise'},{proposals:[{status:'open'}]}])assert(!receptionMenuAvailable({...d,...flags}));
});
test('un menu long reste imprimable et paginé',async()=>{
 const large={...buildReceptionMenu(d),sections:[{title:'Cocktail',items:Array.from({length:70},(_,i)=>'Bouchée de réception '+(i+1))}]};
 const pdf=await PDFDocument.load(await renderReceptionMenu(large));
 assert(pdf.getPageCount()>1);
 assert(pdf.getPages().every(p=>Math.abs(p.getWidth()-595.28)<.01));
});
