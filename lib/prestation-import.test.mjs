import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
registerHooks({resolve(specifier,ctx,next){if((ctx.parentURL?.endsWith('/lib/prestation-import.ts')||ctx.parentURL?.endsWith('/lib/portal.ts')||ctx.parentURL?.endsWith('/lib/contrat.ts'))&&['./model','./portal-fields','./portal','./contrat'].includes(specifier))return next(specifier+'.ts',ctx);return next(specifier,ctx)}});
const {previewOrApply,rowsFrom,purgeSeeds}=await import('./prestation-import.ts');
const {initialState,emptyProductionState,laboEvents}=await import('./model.ts');
const {publicTeamState}=await import('./portal.ts');
const sample={source:'2028!B4',dates:['2028-07-26','2028-07-27'],name:'Mariage test',place:'Salle test',formula:'Osmose',guests:40,guestLabel:'35 adultes + 5 enfants',hours:'15 h'};
test('prévisualisation et répétition ne créent pas de doublon ; aucune écriture atelier',()=>{
 const s=initialState();
 const rows=rowsFrom([sample]);
 assert.throws(()=>rowsFrom([{...sample,name:'Atelier réservé'}]),/atelier/);
 assert.throws(()=>rowsFrom([sample,sample]),/dupliquée/);
 assert.throws(()=>rowsFrom([{...sample,dates:['2028-02-31']}]),/Date/);
 const draft=previewOrApply(s,rows,true,false);assert.equal(draft.state,s);assert.equal(draft.candidates.length,3);
 const a=previewOrApply(s,rows,true,true);
 assert.deepEqual(a.state.workshops,s.workshops);assert.deepEqual(a.state.workshopChecklists,s.workshopChecklists);
 assert.equal(a.state.events.length,1);const e=a.state.events[0];assert.equal(e.formula,'Osmose');assert.equal(e.guests,40);assert.equal(e.id,'cal-2028-B4');
 assert.equal(laboEvents(a.state,'2028-07-29').length,1);assert.equal(laboEvents(a.state,'2028-07-30').length,0);
 assert.equal(a.state.seedArchive[0].events.length,3);assert(!('seedArchive' in publicTeamState(a.state)));
 assert.equal(previewOrApply(a.state,rows,true,true).decisions[0].change,'same');
});
test('les notes réelles et conflits restent sans modification',()=>{
 const s=initialState();s.roadbooks[0].planner='Un vrai contact';
 const a=purgeSeeds(s,true);assert(a.protected.includes(s.events[0].name));assert(a.state.events.some(x=>x.id==='e1'));
 const blank=emptyProductionState();assert.equal(blank.events.length,0);assert.equal(blank.workshops.length,0);
 blank.workshops.push({...s.workshops[0],date:'2028-07-29'});
 assert.equal(previewOrApply(blank,rowsFrom([sample]),false,true).decisions[0].change,'review');
 assert.equal(blank.workshops.length,1);assert.equal(blank.events.length,0);
});

test('archivage explicite : archive les données associées sans toucher aux ateliers, vraies prestations ni aux disponibilités',()=>{
 const s=initialState();s.roadbooks[0].planner='Information ajoutée après installation';
 s.events.push({...s.events[0],id:'vraie-presta',catalogSource:'2027!A1'});
 const a=purgeSeeds(s,true,true);assert.equal(a.candidates.length,3);assert.equal(a.state.events.length,1);
 assert.equal(a.state.events[0].id,'vraie-presta');assert.deepEqual(a.state.availability,s.availability);
 assert.deepEqual(a.state.workshops,s.workshops);
 assert(a.state.seedArchive[0].roadbooks.some(r=>r.planner==='Information ajoutée après installation'));
 s.catering=[{linkedEventId:'e1'}];assert.equal(purgeSeeds(s,true,true).state.events.some(e=>e.id==='e1'),true);
 s.catering=[]; s.events[0].name='Prestation renommée';assert.equal(purgeSeeds(s,true,true).state.events.some(e=>e.id==='e1'),true);
});
