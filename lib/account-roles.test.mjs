import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addAccountRole} from './account-roles.ts';

test('ajoute Cuisine au compte existant sans remplacer les rôles',()=>{
  const existing=["Responsable d'atelier",'Rôle historique'];
  assert.deepEqual(addAccountRole(existing,'Cuisine'),[...existing,'Cuisine']);
  assert.deepEqual(existing,["Responsable d'atelier",'Rôle historique']);
  assert.deepEqual(addAccountRole([...existing,'Cuisine'],'Cuisine'),[...existing,'Cuisine']);
});
test('refuse un rôle inconnu et les rôles existants illisibles',()=>{
  assert.equal(addAccountRole(['Paie'],'inconnu'),null);
  assert.equal(addAccountRole('Paie','Cuisine'),null);
  assert.equal(addAccountRole([null],'Cuisine'),null);
});
