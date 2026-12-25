import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBookDate,validBookDate} from './book-date.ts';

test('la saisie française et le collage transmettent exactement la date ISO',()=>{
 assert.equal(parseBookDate('15/05/2027'),'2027-05-15');
 assert.equal(parseBookDate('  05/01/2027\n'),'2027-01-05');
});

test('une année à cinq chiffres est rejetée sans correction ni troncature',()=>{
 for(const bad of ['15/05/52027','15/05/20270','15/05/027','15/05/27','15/05/2101','15/05/0027','15/05/2019']){
  assert.equal(parseBookDate(bad),'',bad);
 }
 assert.equal(validBookDate('52027-05-15'),false);
});

test('les mêmes limites et la validité calendaire s’appliquent à l’interface et à l’API',()=>{
 for(const bad of ['31/02/2027','29/02/2027','00/01/2027','01/13/2027','2027-05-15','']){
  assert.equal(parseBookDate(bad),'',bad);
 }
 assert.equal(parseBookDate('29/02/2028'),'2028-02-29');
 assert.equal(parseBookDate('01/01/2020'),'2020-01-01');
 assert.equal(parseBookDate('31/12/2100'),'2100-12-31');
 for(const bad of ['2027-02-29','2027-02-31','2020-00-15','2101-01-01'])assert.equal(validBookDate(bad),false,bad);
});
