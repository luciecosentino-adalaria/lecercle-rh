import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanEventVenueCode,effectiveVenueCode,generalPhotoGroup,newVenue,venueInput,venueMapLinks,venueNameKey,venuePhotoKey,withStandardVenueZones} from '../lib/reception-venues';
import {venueFieldVisible,venueOverviewSections,venueOperationsSections,venueSections,zoneFields} from '../lib/reception-venue-fields';

test('La fiche reprend les zones standard sans remplacer les anciens identifiants',()=>{
 const old=[{id:crypto.randomUUID(),name:'Zone Cocktail'},{id:crypto.randomUUID(),name:'Office'}];
 const zones=withStandardVenueZones(old);
 assert.equal(zones.length,9);
 assert.equal(zones[4].id,old[0].id);
 assert.equal(zones[8].id,old[1].id);
 assert.deepEqual(withStandardVenueZones(zones),zones);
 assert.equal(venueNameKey('  Château   Léa  '),'chateau lea');
 assert.equal(venuePhotoKey(zones[4].id,1),old[0].id);
 assert.equal(venuePhotoKey(zones[4].id,2),old[0].id+':2');
 assert.equal(venuePhotoKey(generalPhotoGroup,1),'general:1');
});
test('Les champs techniques et le plan B sont conservés sans importer de données inconnues',()=>{
 const venue=newVenue(' Château fictif ');
 venue.address=' 1 rue Exemple ';
 venue.truck='Ancien plan camion';
 venue.info={insideSeated:'60',outsideStanding:'100',type:'Domaine\nChâteau',featured:'Non',office:'Oui, équipé',equipment:'Friteuse\nCellule',deliveryTime:'08:15',serviceDifficulty:'10',unexpected:'test'};
 venue.zones[1].info={position:'Extérieur',weather:'Sous la véranda',outsideStanding:'80'};
 const result=venueInput(venue);
 assert.equal(result.name,'Château fictif');
 assert.equal(result.address,'1 rue Exemple');
 assert.equal(result.truck,'Ancien plan camion');
 assert.equal(result.info?.type,'Château\nDomaine');
 assert.equal(result.info?.equipment,'Cellule\nFriteuse');
 assert.equal(result.info?.unexpected,undefined);
 assert.equal(result.zones[1].info?.weather,'Sous la véranda');
 assert.throws(()=>venueInput({...venue,info:{serviceDifficulty:'11'}}),/nombre invalide/);
 assert.throws(()=>venueInput({...venue,info:{equipment:'Inconnu'}}),/choix invalide/);
 assert.throws(()=>venueInput({...venue,info:{deliveryTime:'29:00'}}),/horaire invalide/);
 assert.throws(()=>venueInput({...venue,info:{maps:'javascript:alert(1)'}}),/HTTPS/);
 assert.throws(()=>venueInput({...venue,zones:[...venue.zones,{id:crypto.randomUUID(),name:'  piscine ' }]}),/distincte/);
});

test('Les liens de navigation et le code propre à un mariage restent distincts',()=>{
 const venue={...newVenue('Lieu fictif'),address:'1 rue de l’Été & du Soleil'};
 const links=venueMapLinks(venue);
 assert.equal(new URL(links.maps).searchParams.get('query'),venue.address);
 assert.equal(new URL(links.maps).searchParams.get('api'),'1');
 assert.equal(new URL(links.waze).searchParams.get('q'),venue.address);
 assert.equal(venueMapLinks({...venue,info:{maps:'https://maps.app.goo.gl/example'}}).maps,'https://maps.app.goo.gl/example');
 assert.equal(venueMapLinks(newVenue()).waze,'');
 assert.equal(cleanEventVenueCode('  0187  '),'0187');
 assert.equal(effectiveVenueCode('0123',null),'0123');
 assert.equal(effectiveVenueCode('0123','0187'),'0187');
 const delivery=venueSections.flatMap(s=>s.fields).find(f=>f.key==='deliveryPlace')!;
 assert.equal(venueFieldVisible(delivery,{delivery:'Non'}),false);
 assert.equal(venueFieldVisible(delivery,{delivery:'Oui'}),true);
 assert.equal(venueFieldVisible(zoneFields.find(f=>f.key==='weather')!,{position:'Non'}),false);
});

test('Identité et numéros de contact figurent en tête et sont conservés sans modifier les anciennes saisies',()=>{
 assert.deepEqual(venueOverviewSections.map(s=>s.id),['identity','profile','capacity']);
 assert.deepEqual(venueOperationsSections.map(s=>s.id),['truck','office','power','furniture','staff','difficulty']);
 const identity=venueOverviewSections[0].fields;
 assert.ok(identity.findIndex(f=>f.key==='ownerPhone')<identity.findIndex(f=>f.key==='address'));
 assert.equal(identity.find(f=>f.key==='managerPhone')?.kind,'tel');
 const venue={...newVenue('Lieu fictif'),manager:'Ancienne saisie',info:{ownerPhone:' +33 6 00 00 00 01 ',managerPhone:'04 00 00 00 02'}};
 const result=venueInput(venue);
 assert.equal(result.manager,'Ancienne saisie');
 assert.equal(result.info?.ownerPhone,'+33 6 00 00 00 01');
 assert.equal(result.info?.managerPhone,'04 00 00 00 02');
 assert.equal(venueInput(newVenue('Lieu ancien')).info?.ownerPhone,undefined);
});
