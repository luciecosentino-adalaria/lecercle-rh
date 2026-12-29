import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {dossierAlerts} from '../lib/dossier-alerts';
import DossierAlerts from '../components/traiteur/dossier-alerts';

const base={date:'2027-08-22',place:'Domaine',adults:'40',formula:'Osmose',welcome:'17:00',dinner:'20:00'};
const itemIds=(d:Parameters<typeof dossierAlerts>[0])=>dossierAlerts(d).flatMap(group=>group.items.map(item=>item.id));

test('Une fiche interne incomplète signale les essentiels et respecte les replis du planning',()=>{
 assert.deepEqual(itemIds({values:{date:'2027-02-31',formula:'À définir'},stage:'signature'}),['date','place','guests','formula','welcome','dinner']);
 const legacy={values:{...base,adults:'0',formula:'À définir'},guestSource:{total:42},planningSource:{formula:'Symbiose'},stage:'ready' as const};
 assert.deepEqual(dossierAlerts(legacy),[]);
 assert.deepEqual(itemIds({values:{...base,formula:'',bites:'Menu convenu'}}),[]);
 assert.deepEqual(itemIds({values:{...base,formula:'Sur mesure'},custom:true}),['customTitle','customDetails']);
});

test('Les champs optionnels ne comptent que si le service est prévu et seuls les champs manquants sont nommés',()=>{
 const v={...base,brunchInterview:'Oui',brunchDate:'2027-08-23',snackBarScheduled:'Oui',snackBarPlace:'Salon',nightInterview:'Non',nightBar:'Oui',cocktailTwoSteps:'Non',cocktailDrinksPlace:'Jardin'};
 const items=dossierAlerts({values:v}).at(-1)?.items;
 assert.deepEqual(items,[{id:'snackBarTime',label:'Bar à goûter : heure de début'},{id:'brunchDate',label:'Brunch : heure de début, lieu'}]);
 assert.deepEqual(itemIds({values:{...base,brunchTime:'11:00',brunchInterview:'Non'}}),[]);
});

test('Une dégustation et un anniversaire au Labo suivent uniquement leur propre parcours',()=>{
 assert.deepEqual(itemIds({values:{},tasting:true,stage:'signature'}),['date','place']);
 assert.deepEqual(itemIds({values:base,tasting:true}),[]);
 assert.deepEqual(itemIds({values:{},laboBirthday:true}),[]);
 assert.deepEqual(itemIds({values:base,title:'Réception privée',stage:'signed'}),['client-approval']);
 assert.deepEqual(itemIds({values:base,title:'Réception privée',stage:'signed',approvedAt:'2026-12-25'}),[]);
});

test('Le composant de tête se rend côté équipe, sans alerte bloquante ni exposition côté client',()=>{
 const groups=dossierAlerts({values:{},stage:'signed'});
 const internal=renderToStaticMarkup(createElement(DossierAlerts,{screen:'admin',groups,tab:'road',onNavigate:()=>{}}));
 // The shared layout styles every <aside> like a fixed navigation sidebar.
 assert.match(internal,/<section class="pc-dossier-alerts" aria-labelledby="book-dossier-alert-title">/);
 assert.doesNotMatch(internal,/<aside\b/);
 assert.match(internal,/Informations à compléter/);
 assert.match(internal,/Voir : Expérience culinaire/);
 assert.match(internal,/Voir : Validation et historique/);
 assert.doesNotMatch(internal,/role="alert"/);
 assert.equal(renderToStaticMarkup(createElement(DossierAlerts,{screen:'client',groups,tab:'road',onNavigate:()=>{}})),'');
 assert.equal(renderToStaticMarkup(createElement(DossierAlerts,{screen:'team',groups:[],tab:'road',onNavigate:()=>{}})),'');
});
