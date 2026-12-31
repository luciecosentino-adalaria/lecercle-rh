import assert from 'node:assert/strict';
import {test} from 'node:test';
import {childMenuEditor,childMenuTotal,formatChildMenus,readChildMenus,setChildMenuPortions} from '../lib/child-menus.ts';
import {activeServiceValues} from '../lib/event-menu.ts';

test('plusieurs tranches et menus enfants gardent chacun leur nombre de portions',()=>{
 const text='3–9 ans · Burger-frites × 3\n9–14 ans · Menu des adultes en petite portion × 2\n3–9 ans · Fish and chips × 1\n9–14 ans · Nuggets-frites × 4';
 assert.equal(formatChildMenus(readChildMenus(text)),text);
 assert.equal(childMenuTotal(readChildMenus(text)),10);
 assert.throws(()=>readChildMenus('3–9 ans · Burger-frites × 0'),/compris/);
 assert.throws(()=>readChildMenus('10–14 ans · Burger-frites × 2'),/Choisir/);
 assert.throws(()=>readChildMenus('3–9 ans · Burger-frites × 2\n3–9 ans · Burger-frites × 3'),/déjà/);
});

test('la liste remplace le total manuel dans le récapitulatif sans l’effacer du dossier',()=>{
 const old={childMenuCount:'8',childMenuDetails:'Précision ancienne'};
 assert.equal(activeServiceValues(old).childMenuCount,'8');
 const newValues={...old,childMenus:'3–9 ans · Burger-frites × 3'};
 assert.equal(newValues.childMenuCount,'8');
 assert.equal(activeServiceValues(newValues).childMenuCount,undefined);
 assert.equal(activeServiceValues(newValues).childMenus,newValues.childMenus);
 assert.equal(newValues.childMenuDetails,'Précision ancienne');
 assert.equal(activeServiceValues(newValues).childMenuDetails,undefined);
 assert.equal(activeServiceValues({...newValues,childMenus:''}).childMenuCount,undefined);
});

test('changer d’avis remplace le menu entier et conserve les deux nombres de portions',()=>{
 const old=readChildMenus('3–9 ans · Burger-frites × 3\n9–14 ans · Burger-frites × 5');
 const editor=childMenuEditor(old);
 assert.deepEqual(editor,{meal:'Burger-frites',counts:['3','5'],mixed:false});
 const next=setChildMenuPortions(old,'Fish and chips',editor.counts);
 assert.equal(formatChildMenus(next),'3–9 ans · Fish and chips × 3\n9–14 ans · Fish and chips × 5');
 assert.equal(childMenuTotal(next),8);
 assert.equal(formatChildMenus(setChildMenuPortions(next,'Fish and chips',['0','5'])),'9–14 ans · Fish and chips × 5');
 assert.equal(formatChildMenus(setChildMenuPortions(next,'Fish and chips',['0','0'])),'');
 assert.throws(()=>setChildMenuPortions(next,'Burger-frites',['-1','1']),/nombre entier/);
});

test('une saisie historique mixte ne préremplit pas les doubles portions',()=>{
 const old=readChildMenus('3–9 ans · Burger-frites × 8\n3–9 ans · Fish and chips × 8');
 assert.deepEqual(childMenuEditor(old),{meal:'',counts:['',''],mixed:true});
 assert.equal(childMenuTotal(old),16); // No silent inference or migration.
 assert.equal(formatChildMenus(setChildMenuPortions(old,'Fish and chips',['8','0'])),'3–9 ans · Fish and chips × 8');
});
