import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dossierSearchTerms,matchesDossierSearch,dossierCalendarDates,dossierCalendarMonth} from './prestation-search.ts';
const d={title:'Mariage · Ana et Éloi',names:['Ana','Éloi'],values:{date:'2027-08-21',place:'Château des Iris'},planningSource:{dates:['2027-08-21','2027-08-22']}};
const fmt=x=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'UTC'}).format(new Date(x+'T12:00:00Z'));
const match=(query,x=d)=>matchesDossierSearch(x,dossierSearchTerms(query),fmt);
test('suivi indépendant du mois, mots inversés, accents et espaces',()=>{
 assert.ok(match('  ELOI  iris  ')); assert.ok(match('  ')); assert.ok(!match('Éloi avril'));
 assert.ok(match('22 août 2027')); assert.ok(match('21/08/2027'));
 assert.ok(!match('Iris', {names:['Jean'], values:{date:'2026-12-01',place:'Domaine'}}));
});
test('le résultat vise le premier jour du calendrier, ou la date du dossier',()=>{
 assert.deepEqual(dossierCalendarDates(d),['2027-08-21','2027-08-22']);
 assert.equal(dossierCalendarMonth(d),'2027-08');
 assert.equal(dossierCalendarMonth({names:[],values:{date:'2028-01-03'}}),'2028-01');
 assert.equal(dossierCalendarMonth({names:[],values:{}}),undefined);
});
