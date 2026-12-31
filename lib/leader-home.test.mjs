import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanRoles,addAccountRoles,accountRoleOptions,accountIsLeaderHome,validAccountUsername,leaderHomeRequestAllowed,accountCanAdminCatering} from './account-roles.ts';
import {leaderHomeSnapshot} from './leader-home.ts';

test('Leader Home: compte dédié, email Yann et aucune élévation de rôle',()=>{
 assert.deepEqual(cleanRoles(['Leader Home']),['Leader Home']);
 assert.deepEqual(cleanRoles(['Leader Home','Responsable']),[]);
 assert.equal(addAccountRoles(['Leader Home'],['Responsable'],'yann'),null);
 assert.equal(addAccountRoles(['Responsable'],['Leader Home'],'geoffroy'),null);
 assert.deepEqual(accountRoleOptions(['Leader Home'],'yann'),[]);
 assert(accountIsLeaderHome(['Leader Home']));
 assert(!accountCanAdminCatering('home@lecercle-project.fr',['Leader Home']));
 assert(validAccountUsername('home@lecercle-project.fr'));
 assert(validAccountUsername('geoffroy'));
 assert(!validAccountUsername('a@@example.com'));
});
test('Leader Home: seulement lecture dédiée, création / modification lieux et photos, aucun accès direct hors périmètre',()=>{
 const allowed=(path,method='GET')=>leaderHomeRequestAllowed(new Request('https://book.example'+path,{method}));
 for(const [path,method] of [['/api/me','GET'],['/api/leader-home','GET'],['/api/traiteur/lieux','GET'],['/api/traiteur/lieux','POST'],['/api/traiteur/lieux?id=x','GET'],['/api/traiteur/lieux/photo','GET'],['/api/traiteur/lieux/photo','PUT'],['/api/traiteur/lieux/photo','DELETE']])assert(allowed(path,method),method+' '+path);
 for(const [path,method] of [['/api/state','GET'],['/api/state','POST'],['/api/traiteur','GET'],['/api/traiteur','POST'],['/api/traiteur/payments','GET'],['/api/traiteur/payment','POST'],['/api/traiteur/rendez-vous','GET'],['/api/traiteur/calendrier-abonnement','GET'],['/api/roster','GET'],['/api/accounts','GET'],['/api/accounts','POST'],['/api/media','GET'],['/api/leader-home','POST'],['/api/traiteur/lieux?dossier=abcd','GET'],['/api/traiteur/lieux?dossier=abcd','PATCH'],['/api/traiteur/lieux?dossier=abcd','PUT'],['/api/traiteur/photo','GET'],['/api/liste-courses','GET'],['/api/fiches-equipe','GET'],['/api/future-admin-api','GET']])assert(!allowed(path,method),method+' '+path);
});
test('projection positive calendrier / menus, pas de budget ni coordonnées, secrets, notes ou données nominatives de régimes',()=>{
 const snapshot=leaderHomeSnapshot({events:[{id:'one',name:'Mariage',date:'2027-05-01',place:'Domaine',budget:999999},{id:'two',name:'Cocktail',date:'2027-05-02',place:'Autre',budget:999999}],catering:[{id:'d',title:'Mariage',names:['A','B'],eventId:'one',status:'draft',signedAt:'2026-12-31',values:{date:'2027-05-01',place:'Domaine',formula:'Osmose',main:'Canard',notes:'secret roadbook',mignardiseAssortment:'SECRET KITCHEN',mignardiseComment:'SECRET COMMENT',phone:'06SECRET',budget:'999999',nightLongDrinks:'Oui',vegetarianMenuCount:'2'},guestFood:[{name:'GUESTSECRET'}],contracts:[{amount:999999}],keys:{a:{digest:'TOKENSECRET'}},serviceNote:'NOTESECRET'},{id:'archive',title:'ARCHIVESECRET',status:'archived',values:{}}]});
 assert.equal(snapshot.prestations.length,2);
 assert.equal(snapshot.experiences.length,1);
 assert.equal(snapshot.prestations[0].place,'Domaine');
 assert.equal(snapshot.prestations[0].status,'Signé');
 assert(snapshot.experiences[0].fields.some(f=>f.value==='Canard'));
 assert(snapshot.experiences[0].fields.some(f=>f.value==='2'));
 const data=JSON.stringify(snapshot);
 for(const secret of ['999999','06SECRET','GUESTSECRET','TOKENSECRET','NOTESECRET','secret roadbook','ARCHIVESECRET','14 €','SECRET KITCHEN','SECRET COMMENT'])assert(!data.includes(secret),secret);
});
