export const yesNo=['Oui','Non'] as const;
export type FieldSpec={key:string;label:string;kind?:'text'|'note'|'choice'|'check'|'number'|'time'|'link'|'tel';options?:readonly string[];min?:number;max?:number;show?:readonly [string,...string[]]};
export const capacityFields:FieldSpec[]=[
 {key:'insideSeated',label:'Intérieur · assis',kind:'number'},
 {key:'insideStanding',label:'Intérieur · debout',kind:'number'},
 {key:'outsideSeated',label:'Extérieur · assis',kind:'number'},
 {key:'outsideStanding',label:'Extérieur · debout',kind:'number'},
];
export const zoneFields:FieldSpec[]=[
 {key:'position',label:'Configuration',kind:'choice',options:['Intérieur','Extérieur','Non']},
 {key:'weather',label:'Solution de repli en cas de mauvais temps',kind:'note',show:['position','','Intérieur','Extérieur']},
 ...capacityFields.map(f=>({...f,show:['position','','Intérieur','Extérieur']} as FieldSpec)),
];
export const standardVenueZones=[
 ['Salle de réception',['salle de reception','repas','salle repas']],
 ['Jardin',['jardin']],
 ['Piscine',['piscine']],
 ['Cérémonie',['ceremonie','zone ceremonie','ceremonie laique']],
 ['Cocktail',['cocktail','zone cocktail']],
 ['Gâteau',['gateau','zone gateau','dessert']],
 ['Piste de danse',['piste de danse','dancefloor','zone dancefloor']],
 ['Espace sommeil',['espace sommeil','zone sommeil','sommeil']],
] as const;
type VenueSection={id:string;title:string;fields:FieldSpec[]};
export const venueOverviewSections:VenueSection[]=[
 {id:'identity',title:'Identité et contacts',fields:[
  {key:'ownerFirst',label:'Prénom du propriétaire'},{key:'ownerLast',label:'Nom du propriétaire'},
  {key:'ownerPhone',label:'Téléphone du propriétaire',kind:'tel'},
  {key:'managerFirst',label:'Prénom du gestionnaire'},{key:'managerLast',label:'Nom du gestionnaire'},
  {key:'managerPhone',label:'Téléphone du gestionnaire',kind:'tel'},
  {key:'address',label:'Adresse'},
  {key:'maps',label:'Lien Google Maps (facultatif)',kind:'link'},
  {key:'waze',label:'Lien Waze (facultatif)',kind:'link'},
  {key:'addressNote',label:'Commentaire sur l’adresse ou l’entrée',kind:'note'},
 ]},
 {id:'profile',title:'Type de lieu et référencement',fields:[
  {key:'featured',label:'Lieu référencé sur notre site ?',kind:'choice',options:yesNo},
  {key:'type',label:'Type de lieu',kind:'check',options:['Château','Domaine','Mas','Bastide','Villa privée','Appartement','Bateau','Autre']},
  {key:'otherType',label:'Autre type à préciser',show:['type','Autre']},
 ]},
 {id:'capacity',title:'Capacité d’accueil',fields:capacityFields},
];
export const venueOperationsSections:VenueSection[]=[
 {id:'truck',title:'Camions et livraisons',fields:[
  {key:'truckAccess',label:'Passage du camion ?',kind:'choice',options:yesNo},
  {key:'truckParkingLog',label:'Parking camion logistique'},
  {key:'truckParkingCold',label:'Parking camion frigorifique'},
  {key:'delivery',label:'Livraison à prévoir ?',kind:'choice',options:yesNo},
  {key:'deliveryPlace',label:'Point de livraison',show:['delivery','Oui']},
  {key:'deliveryTime',label:'Heure de livraison',kind:'time',show:['delivery','Oui']},
  {key:'deliverySecure',label:'Zone de livraison sécurisée ?',kind:'choice',options:yesNo,show:['delivery','Oui']},
 ]},
 {id:'office',title:'Office',fields:[
  {key:'office',label:'Office',kind:'choice',options:['Non','Oui, non équipé','Oui, équipé']},
  {key:'equipment',label:'Équipement de l’office',kind:'check',show:['office','Oui, équipé'],options:['Frigo','Chambre froide','Four','Plaques à induction','Autres plaques','Cellule','Étuve','Chauffe-assiettes','Plonge','Plans de travail','Friteuse']},
  {key:'otherPlates',label:'Précisions sur les autres plaques',show:['equipment','Autres plaques']},
 ]},
 {id:'power',title:'Électricité',fields:[
  {key:'officePower',label:'Électricité en office et puissance (A, kW, prises…)'},
  {key:'cocktailPower',label:'Électricité zone cocktail'},
  {key:'mealPower',label:'Électricité zone repas'},
  {key:'breaker',label:'Localisation du disjoncteur'},
 ]},
 {id:'furniture',title:'Mobilier',fields:[
  {key:'tables',label:'Tables disponibles ?',kind:'choice',options:yesNo},
  {key:'tableShapes',label:'Forme des tables',kind:'check',options:['Rondes','Rectangulaires'],show:['tables','Oui']},
  {key:'roundSize',label:'Diamètre des tables rondes (cm)',show:['tableShapes','Rondes']},
  {key:'rectSize',label:'Dimensions des tables rectangulaires (cm)',show:['tableShapes','Rectangulaires']},
  {key:'chairs',label:'Chaises disponibles ?',kind:'choice',options:yesNo},
  {key:'stands',label:'Mange-debout disponibles ?',kind:'choice',options:yesNo},
  {key:'standCount',label:'Nombre de mange-debout',kind:'number',show:['stands','Oui']},
  {key:'standSize',label:'Dimensions des mange-debout (cm)',show:['stands','Oui']},
  {key:'catererTables',label:'Tables traiteur disponibles ?',kind:'choice',options:yesNo},
  {key:'furnitureNotes',label:'Autre mobilier et remarques (ancien, chiné…)',kind:'note'},
 ]},
 {id:'staff',title:'Espaces de l’équipe',fields:[
  {key:'toilets',label:'Toilettes pour les équipes ?',kind:'choice',options:yesNo},
  {key:'showers',label:'Douches pour les équipes ?',kind:'choice',options:yesNo},
  {key:'teamMeals',label:'Zone repas pour les équipes ?',kind:'choice',options:yesNo},
  {key:'teamMealsLocation',label:'Emplacement de la zone repas équipe',show:['teamMeals','Oui']},
 ]},
 {id:'difficulty',title:'Difficulté du lieu',fields:[
  {key:'serviceDifficulty',label:'Difficulté du service (1 à 10)',kind:'number',min:1,max:10},
  {key:'officeDifficulty',label:'Difficulté en office (1 à 10)',kind:'number',min:1,max:10},
 ]},
];
export const venueSections=[...venueOverviewSections,...venueOperationsSections];
export type VenueValues=Record<string,string>;
export function venueFieldVisible(spec:FieldSpec,values:VenueValues):boolean{
 if(!spec.show)return true;
 const [key,...allowed]=spec.show;
 const value=values[key]??'';
 return allowed.some(x=>value.split('\n').includes(x));
}
