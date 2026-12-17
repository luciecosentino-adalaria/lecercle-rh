import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildShoppingList} from './shopping-list.ts';

const ingredient=(name,quantity,unit,extra={})=>({type:'ingredient',name,quantity,unit,comment:'',...extra});
const fiche=(id,yieldText,ingredients)=>({id,title:id,yield:yieldText,ingredients});
const line=(recipe,quantity=150,unit='pièces',catalogVersion=1)=>({label:recipe,recipe,quantity,unit,catalogVersion});
test('les quantités suivent le rendement et additionnent les unités compatibles de la version utilisée',()=>{
 const first=fiche('Choux','100 pièces',[ingredient('Farine','0,5','kg'),ingredient('Lait','20','cl')]);
 const second=fiche('Cake','50 pièces cocktail',[ingredient('farine','250','gr'),ingredient('Lait','200','ml')]);
 const changed=fiche('Choux','100 pièces',[ingredient('Farine','200','kg')]);
 const list=buildShoppingList([line('Choux'),line('Cake',50)],new Map([[1,[first,second]],[2,[changed]]]));
 assert.deepEqual(list.ingredients,[{label:'Farine',quantity:1,unit:'kg'},{label:'Lait',quantity:500,unit:'ml'}]);
 assert.deepEqual(list.review,[]);
});
test('une recette maison se décompose et un achat prêt à servir est compté séparément',()=>{
 const sauce=fiche('Sauce','1 L',[ingredient('Tomates','800','g')]);
 const dish=fiche('Plat','100 personnes',[ingredient('Sauce','250','ml',{homemade:true,recipeId:'Sauce'})]);
 const bought={...line('Tomates',8),purchased:true};
 const list=buildShoppingList([line('Plat',200,'portions'),bought],new Map([[1,[dish,sauce]]]));
 assert.deepEqual(list.ingredients,[{label:'Tomates',quantity:400,unit:'g'}]);
 assert.deepEqual(list.purchases,[{label:'Tomates',quantity:8,unit:'pièces'}]);
 assert.deepEqual(list.review,[]);
});
test('les données ambiguës, unités incompatibles et liens incomplets restent à vérifier',()=>{
 const uncertain=fiche('Dessert','1 cake ou 12 minis',[ingredient('Œufs','2','pièces')]);
 const valid=fiche('Plat','100 pièces',[
  ingredient('Sel','PM','g'),ingredient('Beurre','5','?'),
  ingredient('Sauce','50','g',{homemade:true}),ingredient('Pâte','50','g',{homemade:true,recipeId:'Pâte'}),
  ingredient('Eau','50','ml')
 ]);
 const loop=fiche('Pâte','50 g',[ingredient('Pâte','5','g',{homemade:true,recipeId:'Pâte'})]);
 const list=buildShoppingList([line('Dessert'),line('Plat',30,'kg'),line('Plat',100),line('Absente')],new Map([[1,[uncertain,valid,loop]]]));
 assert.deepEqual(list.ingredients,[{label:'Eau',quantity:50,unit:'ml'}]);
 assert.deepEqual(list.review.map(x=>x.item),['Dessert','Plat','Sel','Beurre','Sauce','Pâte','Absente']);
});
