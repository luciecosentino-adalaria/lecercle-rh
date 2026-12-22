import assert from 'node:assert/strict';
import {test} from 'node:test';
import {childMenuTotal,formatChildMenus,readChildMenus,setChildMenuPortions} from '../lib/child-menus.ts';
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
 assert.equal(activeServiceValues(newValues).childMenuDetails,'Précision ancienne');
});

test('un même menu prend deux nombres de portions sans écraser un autre choix déjà saisi',()=>{
 const old=readChildMenus('3–9 ans · Fish and chips × 1\n9–14 ans · Burger-frites × 2');
 const next=setChildMenuPortions(old,'Burger-frites',['3','4']);
 assert.equal(formatChildMenus(next),'3–9 ans · Fish and chips × 1\n3–9 ans · Burger-frites × 3\n9–14 ans · Burger-frites × 4');
 assert.equal(formatChildMenus(setChildMenuPortions(next,'Burger-frites',['0','5'])),'3–9 ans · Fish and chips × 1\n9–14 ans · Burger-frites × 5');
 assert.throws(()=>setChildMenuPortions(next,'Burger-frites',['-1','1']),/nombre entier/);
});
