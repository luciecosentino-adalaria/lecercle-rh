import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OPERATIONS_ROLES,accountCanAdminCatering,accountRoleOptions,addAccountRoles,cleanRoles,visibleAccountRoles} from './account-roles.ts';

test('ajoute plusieurs rôles sans remplacer les rôles existants',()=>{
  const existing=["Responsable d'atelier",'Rôle historique'];
  assert.deepEqual(addAccountRoles(existing,['Cuisine','Logistique'],'anne'),[...existing,'Cuisine','Logistique']);
  assert.deepEqual(existing,["Responsable d'atelier",'Rôle historique']);
  assert.deepEqual(addAccountRoles([...existing,'Cuisine'],['Cuisine','Cuisine'],'anne'),[...existing,'Cuisine']);
});
test('les lots invalides ne modifient aucun rôle',()=>{
  assert.equal(addAccountRoles(['Paie'],['inconnu','Cuisine'],'anne'),null);
  assert.equal(addAccountRoles('Paie',['Cuisine'],'anne'),null);
  assert.equal(addAccountRoles([null],['Cuisine'],'anne'),null);
});
test('seule Lucie déjà Responsable peut recevoir le rôle Webmaster',()=>{
  assert.equal(addAccountRoles(['Cuisine'],['Responsable','Webmaster'],'lucie'),null);
  assert.equal(addAccountRoles(['Responsable'],['Webmaster'],'anne'),null);
  assert(!accountRoleOptions(['Responsable'],'anne').includes('Webmaster'));
  assert(!cleanRoles(['Webmaster']).length);
  assert(accountRoleOptions(['Responsable'],'lucie').includes('Webmaster'));
  const roles=addAccountRoles(['Responsable'],['Cuisine','Webmaster'],'lucie');
  assert.deepEqual(roles,['Responsable','Cuisine','Webmaster']);
  assert.deepEqual(visibleAccountRoles(roles,'lucie'),['Cuisine','Webmaster']);
  assert.deepEqual(visibleAccountRoles(roles,'anne'),['Responsable','Cuisine']);
});
test('Geoffroy conserve ses droits et seuls les deux rôles de Lucie ouvrent les mêmes actions',()=>{
  assert(accountCanAdminCatering('Geoffroy',['Responsable']));
  assert(!accountCanAdminCatering('geoffroy',['Webmaster']));
  assert(accountCanAdminCatering('lucie',['Responsable','Webmaster']));
  assert(!accountCanAdminCatering('lucie',['Responsable']));
  assert(!accountCanAdminCatering('lucie',['Webmaster']));
  assert(!accountCanAdminCatering('autre',['Responsable','Webmaster']));
});

test('les métiers opérationnels remplacent Équipier sans attribuer un métier par défaut',()=>{
  assert.deepEqual(OPERATIONS_ROLES,['Serveur','Maître d’hôtel','Cuisine','Logistique']);
  assert.deepEqual(cleanRoles([...OPERATIONS_ROLES,'Équipier']),[...OPERATIONS_ROLES]);
  assert.deepEqual(cleanRoles(['Équipier']),[]);
  assert.equal(addAccountRoles(['Cuisine'],['Équipier'],'anne'),null);
  assert(!accountRoleOptions(['Équipier'],'anne').includes('Équipier'));
  assert.deepEqual(visibleAccountRoles(['Équipier'],'legacy'),['Métier à préciser']);
  assert.deepEqual(visibleAccountRoles(['Équipier','Paie'],'legacy'),['Paie']);
  assert.deepEqual(addAccountRoles(['Équipier','Paie'],['Maître d’hôtel'],'legacy'),['Paie','Maître d’hôtel']);
  assert.deepEqual(addAccountRoles(['Équipier'],['Leader expérience'],'legacy'),['Équipier','Leader expérience']);
});

test('la vue globale des missions dépend du rôle administratif, pas du métier',async()=>{
  const {accountCanViewAllMissions}=await import('./account-roles.ts');
  for(const roles of [['Responsable'],['Responsable','Cuisine','Webmaster'],['Webmaster']])assert(accountCanViewAllMissions(roles));
  for(const roles of [[],['Cuisine'],['Serveur'],['Logistique'],['Leader Home'],['Paie'],['Leader expérience']])assert(!accountCanViewAllMissions(roles));
});
