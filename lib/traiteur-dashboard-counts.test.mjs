import {test} from 'node:test';
import assert from 'node:assert/strict';
import {upcomingDossierCounts} from './traiteur-dashboard-counts.ts';
test('compte les dossiers à venir, les options et un seul brunch par dossier',()=>{
 const today='2026-12-16',date='2027-08-21',event=(id,extra={})=>({id,status:'draft',values:{date},...extra});
 const a=event('a',{occasion:'Mariage',values:{date,brunchTime:'11:00',brunch:'Buffet',part6:'24'}});
 assert.deepEqual(upcomingDossierCounts([a,a,event('b',{title:'Brunch famille'}),event('c',{occasion:'Mariage',values:{date,brunch:'Non'}}),event('d',{occasion:'Mariage',tasting:true}),event('e',{occasion:'Mariage',status:'archived'}),event('f',{occasion:'Mariage',values:{date:'2026-12-15'}}),event('g',{title:'Séminaire',values:{date,brunch:'À confirmer'}})],today),{weddings:2,brunches:2});
});
