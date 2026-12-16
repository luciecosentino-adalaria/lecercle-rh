import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanFiches,saveFiche,checkFicheLinks} from './fiches-equipe.ts';
const fiche=(id,title)=>({id,title,page:27,category:'Cuisine',yield:'1 kg',prepTime:'20 min',ingredients:[{name:'Oignon',quantity:'1',unit:'kg',comment:''}],steps:[{text:'Cuire.'}],ovenNotes:[],reviewNotes:[]});
test('editing preserves stable id, source page and untouched recipes',()=>{
 const old=cleanFiches([fiche('fiche-27-1','Filet mignon'),fiche('confit','Confit d’oignon')]);
 const edited=saveFiche(old,'fiche-27-1',{...old[0],id:'ignored',page:88,ingredients:[{name:'Confit d’oignon',quantity:'600',unit:'g',homemade:true,recipeId:'confit',costEUR:87}]},'not-used');
 assert.equal(edited[0].id,'fiche-27-1');assert.equal(edited[0].page,27);
 assert.equal(edited[1],old[1]);assert.equal(edited[0].ingredients[0].recipeId,'confit');
 assert(!JSON.stringify(edited).includes('costEUR'));assert.equal(old[0].ingredients[0].name,'Oignon');
});
test('manual creation, unresolved prep and invalid links',()=>{
 const parent=fiche('plat','Plat');
 const made=saveFiche([parent],null,{...fiche('ignored','Préparation'),ingredients:[{name:'Base',homemade:true}]},'manuel-abc');
 assert.equal(made[1].page,1);assert.equal(made[1].ingredients[0].homemade,true);assert(!made[1].ingredients[0].recipeId);
 assert.throws(()=>saveFiche([parent],null,fiche('ignored','Plat'),'manuel-def'),/déjà/);
 assert.throws(()=>saveFiche([parent],'plat',{...parent,ingredients:[{name:'Prep',homemade:true,recipeId:'absent'}]},'none'),/introuvable/);
});
test('recipe dependency cycles are rejected at any depth',()=>{
 const a={...fiche('a','A'),ingredients:[{name:'B',homemade:true,recipeId:'b'}]};
 const b={...fiche('b','B'),ingredients:[{name:'C',homemade:true,recipeId:'c'}]};
 const c={...fiche('c','C'),ingredients:[{name:'A',homemade:true,recipeId:'a'}]};
 assert.throws(()=>checkFicheLinks(cleanFiches([a,b,c])),/Boucle/);
});
