import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accountCanAdminCatering,accountRoleOptions,addAccountRoles,cleanRoles,visibleAccountRoles} from './account-roles.ts';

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
