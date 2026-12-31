import {starterInFormula} from './event-menu.ts';
export {starterInFormula} from './event-menu.ts';
import {menuSelectionLabels,type MenuSelectionField} from './menu-selections.ts';
import {tableCounts} from './book-reception.ts';
import {weddingTimelineIds} from './book-timeline.ts';
import {isBookStage} from './book-details.ts';
export type Field = {id:string; label:string; kind:'text'|'date'|'number'|'time'|'long'|'menu'|'checklist'|'checkbox'|'choice'; required?:boolean};
export const road:Field[]=[
 {id:'date',label:'Date de l’événement',kind:'date',required:true},{id:'place',label:'Lieu de réception',kind:'text',required:true},
 {id:'adults',label:'Adultes',kind:'number'},{id:'children',label:'Enfants',kind:'number'},{id:'providers',label:'Prestataires à table',kind:'number'},
 {id:'planner',label:'Organisation / wedding planner',kind:'text'},{id:'access',label:'Accès, livraison et horaires d’accès',kind:'long'},
 {id:'tablewareChoices',label:'Vaisselle',kind:'checklist'},
 ...tableCounts.map(([id,label]):Field=>({id,label,kind:'number'})),
 {id:'decor',label:'Décoration et installation',kind:'long'},
 {id:'planB',label:'Plan B en cas d’intempéries',kind:'long'},{id:'external',label:'Prestataires et arrivée sur site',kind:'long'},
 {id:'tastingDate',label:'Date de dégustation',kind:'date'},
 {id:'mairie',label:'Heure de la mairie',kind:'time'},{id:'mairiePlace',label:'Lieu de la mairie',kind:'text'},
 {id:'welcomeDate',label:'Date de début du Welcomer',kind:'date'},{id:'welcome',label:'Accueil des invités',kind:'time'},{id:'welcomeEndDate',label:'Date de fin du Welcomer',kind:'date'},{id:'welcomePlace',label:'Lieu de l’accueil',kind:'text'},
 {id:'snackBarScheduled',label:'Bar à goûter prévu ?',kind:'choice'},{id:'snackBarTime',label:'Horaire du bar à goûter',kind:'time'},{id:'snackBarPlace',label:'Lieu du bar à goûter',kind:'text'},
 {id:'ceremony',label:'Heure de la cérémonie',kind:'time'},{id:'ceremonyPlace',label:'Lieu de la cérémonie',kind:'text'},{id:'secularOnSite',label:'Cérémonie laïque sur le lieu de réception',kind:'checkbox'},
 {id:'photo',label:'Heure des photos',kind:'time'},{id:'photographer',label:'Photographe',kind:'text'},{id:'photoLocation',label:'Lieu des photos',kind:'text'},{id:'photosOnSite',label:'Photos sur le lieu de réception',kind:'checkbox'},
 {id:'cocktailTwoSteps',label:'Cocktail en deux temps ?',kind:'choice'},{id:'cocktailDrinks',label:'Cocktail · boissons seules',kind:'time'},{id:'cocktailDrinksPlace',label:'Lieu des boissons seules',kind:'text'},{id:'cocktail',label:'Cocktail',kind:'time'},{id:'cocktailPlace',label:'Lieu du cocktail',kind:'text'},
 {id:'stationName',label:'Intitulé de l’animation 1',kind:'text'},{id:'stationTime',label:'Animation culinaire 1',kind:'time'},{id:'stationPlace',label:'Lieu de l’animation 1',kind:'text'},
 {id:'stationName2',label:'Intitulé de l’animation 2',kind:'text'},{id:'stationTime2',label:'Animation culinaire 2',kind:'time'},{id:'stationPlace2',label:'Lieu de l’animation 2',kind:'text'},
 {id:'stationName3',label:'Intitulé de l’animation 3',kind:'text'},{id:'stationTime3',label:'Animation culinaire 3',kind:'time'},{id:'stationPlace3',label:'Lieu de l’animation 3',kind:'text'},
 {id:'dinner',label:'Repas / entrée en salle',kind:'time'},{id:'dinnerPlace',label:'Lieu de l’entrée en salle',kind:'text'},{id:'festiveEntrance',label:'Entrée festive ?',kind:'choice'},
 {id:'amuseTime',label:'Heure de la mise en bouche',kind:'time'},{id:'amusePlace',label:'Lieu de la mise en bouche',kind:'text'},
 {id:'starterTime',label:'Heure de service de l’entrée',kind:'time'},{id:'starterPlace',label:'Lieu du service de l’entrée',kind:'text'},
 {id:'mainTime',label:'Heure de service du plat',kind:'time'},{id:'mainPlace',label:'Lieu du service du plat',kind:'text'},
 {id:'cheeseTime',label:'Heure de service du fromage',kind:'time'},{id:'cheesePlace',label:'Lieu du service du fromage',kind:'text'},
 {id:'trouNormandTime',label:'Heure du trou normand',kind:'time'},{id:'trouNormandPlace',label:'Lieu du trou normand',kind:'text'},
 {id:'cakeTime',label:'Dessert / gâteau',kind:'time'},{id:'cakePlace',label:'Lieu du gâteau',kind:'text'},
 {id:'dance',label:'Ouverture de bal',kind:'time'},{id:'dancePlace',label:'Lieu de l’ouverture de bal',kind:'text'},
 {id:'night',label:'Bar de nuit',kind:'time'},{id:'nightPlace',label:'Lieu du bar de nuit',kind:'text'},{id:'serviceFinishTime',label:'Heure de fin de prestation',kind:'time'},
 {id:'brunchDate',label:'Date du brunch',kind:'date'},{id:'brunchTime',label:'Brunch',kind:'time'},{id:'brunchPlace',label:'Lieu du brunch',kind:'text'},
 {id:'notes',label:'Autres détails du déroulé',kind:'long'},
];
const menuSelectionField=(id:MenuSelectionField):Field=>({id,label:menuSelectionLabels[id],kind:'checklist'});
const serviceField=(id:string,label:string,kind:Field['kind']='choice'):Field=>({id,label,kind});
export const culinary:Field[]=[
 {id:'customTitle',label:'Nom de la prestation personnalisée',kind:'text'},
 {id:'customDetails',label:'Contenu de la prestation personnalisée',kind:'long'},
 {id:'formula',label:'Formule du devis',kind:'menu'},
 serviceField('personalizedFormula','Formule personnalisée · choix supplémentaires sur devis','checkbox'),
 serviceField('globalDiet','Exigence alimentaire pour l’ensemble de la prestation'),
 serviceField('dietInterview','Avez-vous des invités avec des régimes alimentaires particuliers ?'),
 serviceField('nightInterview','Prévoir un bar de nuit ?'),serviceField('brunchInterview','Prévoir un brunch ?'),
 serviceField('snackBarNotes','À servir au bar à goûter','long'),
 {id:'bites',label:'Pièces cocktail',kind:'checklist'},
 menuSelectionField('station'),{id:'starter',label:'Entrée',kind:'text'},
 serviceField('starterOptionEnabled','Entrée optionnelle','checkbox'),menuSelectionField('optionalStarter'),
 serviceField('amuseOptionEnabled','Mise en bouche optionnelle','checkbox'),menuSelectionField('optionalAmuse'),menuSelectionField('main'),menuSelectionField('sides'),
 menuSelectionField('optionalMain'),menuSelectionField('optionalSides'),
 {id:'cheese',label:'Fromages',kind:'text'},menuSelectionField('dessert'),{id:'chouxFlavours',label:'Arômes des choux',kind:'checklist'},menuSelectionField('brunch'),serviceField('brunchType','Type de brunch'),{id:'portions',label:'Quantités et options à préciser',kind:'long'},
 ...(['welcomeFountains','wine','soft','extraFountains','drinkOptions','wineColours','dinnerWineColours'] as const).map(menuSelectionField),
 serviceField('extraFountainOrders','Quantités de fontaines commandées','long'),serviceField('mojitoFlavour','Parfum du mojito'),
 serviceField('welcomeLemonadeStyle','Citronnade au welcome · variante'),serviceField('cocktailLemonadeStyle','Citronnade au cocktail · variante'),serviceField('champenoiseFlavour','Parfum de la soupe champenoise'),
 serviceField('welcomeTeaFlavour','Parfum du thé glacé','text'),serviceField('welcomeOther','Autre fontaine ou boisson d’accueil','text'),
 serviceField('extraBitesEnabled','Pièces cocktail supplémentaires'),serviceField('extraBites','Choisir les pièces supplémentaires','checklist'),
 serviceField('doubledBitesEnabled','Certaines pièces sont doublées'),serviceField('doubledBites','Sélectionner les pièces à doubler','checklist'),
 serviceField('cocktailWine','Vin au cocktail'),serviceField('cocktailWineProvided','Le Cercle fournit le vin du cocktail','checkbox'),serviceField('cocktailWineNotes','Précisions sur le vin au cocktail','long'),serviceField('cocktailSoftProvided','Le Cercle fournit les softs','checkbox'),
 serviceField('cocktailBarNotes','Bar à cocktails : choix et précisions','long'),
 serviceField('cocktailAlcoholNotes','Précisions sur les alcools','long'),serviceField('beerBarNotes','Précisions sur le bar à bières','long'),serviceField('beerTapNotes','Précisions sur la tireuse à bière','long'),serviceField('nightBarNotes','Bar de nuit : précisions','long'),serviceField('nightProvidedByCouple','Ce que les mariés mettent à disposition','long'),
 menuSelectionField('cocktailSoftChoices'),serviceField('cocktailJuiceFlavours','Parfums des jus de fruits','text'),serviceField('cocktailSoftOther','Autres softs à préciser','text'),
 serviceField('cocktailChampagne','Bulles au cocktail'),serviceField('cocktailChampagneOther','Autres bulles au cocktail','text'),serviceField('cocktailChampagneTower','Champagne Tower au cocktail','checkbox'),
 serviceField('dinnerWine','Vin au repas'),serviceField('dinnerWineSupplier','Qui fournit le vin du repas ?'),serviceField('dinnerWineNotes','Précisions sur le vin au repas','long'),
 serviceField('dinnerWater','Eau au repas'),serviceField('dinnerWaterSupplier','Qui fournit l’eau du repas ?'),
 serviceField('childMenus','Menus enfants par tranche et menu','long'),
 serviceField('childMenuCount','Menu enfant · nombre','number'),
 serviceField('childMenuDetails','Menu enfant · choix et répartition','text'),
 serviceField('vegetarianMenuCount','Menus végétariens · nombre','number'),
 serviceField('veganMenuCount','Menus végans · nombre','number'),
 serviceField('halalMenuCount','Menus halal · nombre','number'),
 serviceField('kosherMenuCount','Menus casher · nombre','number'),
 serviceField('allergyGuestCount','Allergies · nombre de convives','number'),
 serviceField('distinctSpecialMealCount','Repas adultes ou prestataires de remplacement · sans doublon','number'),
 serviceField('cocktailAdultCount','Adultes au cocktail · total, invités supplémentaires compris','number'),
 serviceField('veganCheese','Fauxmage','checkbox'),serviceField('veganCheeseCount','Nombre de portions de fauxmage végan','number'),
 serviceField('cheeseWine','Vin servi avec le fromage'),
 serviceField('dessertByCouple','Dessert fourni par les mariés','checkbox'),serviceField('dessertFlavour','Parfum et précisions du dessert','text'),serviceField('macaronFlavours','Arômes des macarons','text'),serviceField('entremetsNotes','Commentaire pour l’entremets','long'),
 serviceField('trouNormandEnabled','Trou normand en option','checkbox'),serviceField('trouNormandChoice','Choix du trou normand','text'),serviceField('trouNormandCustom','Précisions du trou normand','long'),
 serviceField('mignardisesEnabled','Assortiment de mignardises','checkbox'),serviceField('mignardiseAssortment','Assortiment de mignardises','long'),serviceField('mignardiseComment','Commentaire pour les mignardises','long'),
 serviceField('iceCreamBar','Bar à glace en option','checkbox'),serviceField('fruitBar','Bar à fruits en option','checkbox'),
 serviceField('dessertChampagne','Bulles au dessert'),serviceField('dessertChampagneOther','Autres bulles au dessert','text'),serviceField('dessertChampagneTower','Champagne Tower au dessert','checkbox'),
 serviceField('snackEnabled','Snacking de nuit en option','checkbox'),menuSelectionField('snackChoices'),
 serviceField('nightLongDrinks','Option bar de nuit · 14 € / personne (3 long drinks)','choice'),serviceField('nightDrink1','Long drink 1','text'),serviceField('nightDrink2','Long drink 2','text'),serviceField('nightDrink3','Long drink 3','text'),
 serviceField('nightBar','Bar de nuit'),serviceField('nightService','Service du bar de nuit'),serviceField('nightAlcoholSupplier','Qui fournit l’alcool du bar de nuit ?'),
 {id:'diet',label:'Précisions sur les régimes et les allergies (sans noms)',kind:'long'},
];
export const parts:Field[]=['Accueil','Cocktail','Animation','Repas','Dessert','Bar de nuit','Brunch','Petit-déjeuner','Collation','Déjeuner','Livraison','Autre temps fort'].map((label,i)=>({id:'part'+i,label:(i<2?'Convives supplémentaires · ':'Convives · ')+label,kind:'number'}));
const boundedRoad=road.flatMap(f=>isBookStage(f.id)?[f,{id:f.id+'End',label:f.label+' · fin',kind:'time' as const}]:[f]);
road.splice(0,road.length,...boundedRoad,...parts);
// Keep old values and backup labels without exposing the retired inputs for editing.
const legacyRoadFields:Field[]=[{id:'tableware',label:'Vaisselle · ancienne saisie',kind:'text'},{id:'linen',label:'Nappage · ancienne saisie',kind:'text'},{id:'council',label:'Rendez-vous avec Le Cercle · ancien champ',kind:'date'}];
export const allFields=[...road,...legacyRoadFields,...culinary];
export const formulas=['À définir','Osmose','Symbiose','Fusion','Infini','Flora','Gaïa','Eden','Brasero Starter','Brasero Premium','Brasero Haut de gamme','Welcome Party','Bars à Food','Brunch Banquet','Brunch Party','Brunch Banquet + Party','Plateau Grazing','Sur mesure'];
const essentials=['Choux fromager','Mini pissaladière','Croissant au saumon','Focaccia tomate et burrata','Mini burger chèvre pané, miel','Mini bagel saumon et cream cheese','Brochettes de crevettes et combawa','Chips de sarrasin, crème de carotte et noisette','Stick de gaufre de patate douce, fromage frais','Gaspacho de légumes de saison'];
const premium=['Mini croque truffé','Fleur de courgette','Blinis, crème d’Isigny et saumon fumé','Ceviche de dorade, crème de coco et sarrasin','Macaron salé au chèvre frais, saumon et ciboulette'];
const excellence=['Mini lobster roll','Rouleau de printemps fleuri','Mini Saint-Jacques marinée et chorizo','Mini entremets de légumes, croquant au parmesan','Nuage d’herbes, citron, cèpes et croustillant aux fleurs'];
const vegetal=['Crostini de pêche, ricotta et miel','Feta, olive noire et pastèque','Cromesqui aux tomates séchées','Poire et roquefort','Panna cotta gorgonzola et confit de kumquat','Petit jardin : crudités, aïoli d’avocat, tapenades','Mini layer cake de polenta','Mini fougasse végétale, tomates séchées et olives','Croustillant de tofu','Falafels petits pois et menthe','Falafels lentilles corail','Rouleaux de printemps végétaux','Chips de sarrasin, crème de carotte et noisette','Soupe froide de lentille corail et curry','Gaufre de patate douce et guacamole'];
export type CocktailGroup={title:string;items:readonly string[];included:number;extra?:string};
type Cocktail={mode:'catalog';groups:CocktailGroup[];notice:string}|{mode:'pick'|'custom'|'none';notice:string};
const tiers:Record<string,number>={Osmose:0,Symbiose:1,Fusion:2,'Brasero Starter':0,'Brasero Premium':1,'Brasero Haut de gamme':2};
const vegetalCounts:Record<string,number>={Flora:8,'Gaïa':10,Eden:12};
const noBites=['Welcome Party','Brunch Banquet','Brunch Party','Brunch Banquet + Party','Plateau Grazing'];
export function cocktailFor(formula:string):Cocktail{
 if(!formula||formula==='À définir')return {mode:'pick',notice:'Les pièces à cocher apparaîtront lorsque Le Cercle renseignera la formule du devis.'};
 if(formula==='Infini'||formula==='Sur mesure')return {mode:'custom',notice:'Le cocktail se compose sur devis. Indiquez ici les pièces convenues avec Le Cercle.'};
 if(noBites.includes(formula))return {mode:'none',notice:'Cette formule ne comprend pas de carte de pièces cocktail à cocher. Pour une demande en plus, utilisez le champ « Quantités et options à préciser ».'};
 if(Object.hasOwn(vegetalCounts,formula))return {mode:'catalog',groups:[{title:'Carte végétale',items:vegetal,included:vegetalCounts[formula]}],notice:'La répartition des gammes et les adaptations véganes sont à confirmer. Certaines pièces de cette carte contiennent des produits laitiers.'};
 const optional=formula==='Bars à Food';
 if(!optional&&!Object.hasOwn(tiers,formula))return {mode:'custom',notice:'Précisez les pièces confirmées au devis.'};
 const tier=tiers[formula]??0;
 return {mode:'catalog',groups:[
  {title:'Essentielles',items:essentials,included:optional?0:8,extra:optional?'Cocktail en option, sur devis.':undefined},
  {title:'Premium',items:premium,included:!optional&&tier>=1?2:0,extra:'Hors dotation : +0,50 € TTC par bouchée, à confirmer au devis.'},
  {title:'Excellence',items:excellence,included:!optional&&tier>=2?2:0,extra:'Hors dotation : +0,90 € TTC par bouchée, à confirmer au devis.'},
 ],notice:optional?'Cocktail dînatoire en option. Cochez les pièces à faire confirmer au devis.':'Choisissez les pièces de votre formule. Les choix en plus n’ajoutent aucun montant automatiquement : seul le devis validé fait foi.'};
}

export function allCocktailChoices(){
 const seen=new Set<string>();
 return ['Fusion','Eden'].flatMap(formula=>{
  const card=cocktailFor(formula);
  if(card.mode!=='catalog')return [];
  return card.groups.flatMap(g=>{
   const items=g.items.filter(x=>{if(seen.has(x))return false;seen.add(x);return true;});
   return items.length?[{title:g.title,items}]:[];
  });
 });
}

export const suggestions:Record<string,string[]>={station:['Plancha terre / mer','Bar à pâtes dans la meule','Bar à sushis','Bar à œuf parfait','Bar à burgers','Bar à mezzés'],main:['Pad thaï au poulet','Pad thaï aux crevettes','Croustillant de saumon et riz sauvage','Filet de dorade, sauce vierge','Filet mignon de porc en croûte de tapenade','Effiloché de canard, sauce vanille'],starter:['Pissaladière','Tartare de truite, citron caviar','Tarte tatin de légumes de saison','Carpaccio de tomate et burrata, pesto et pignons'],wine:['Vin blanc, sureau et mûres','Vin rosé, hibiscus','Sangria maison'],soft:['Citronnade','Pamplemoussade','Thé glacé pêche','Thé glacé citron','Thé glacé pastèque','Thé glacé passion']};

export const receptionBirthdayKind='Anniversaire de réception';
export const occasions=['Mariage',receptionBirthdayKind,'Séminaire','Cheffe privée','Autre événement','Dégustation'];
export const brochures=['Traiteur','Entreprise','Cheffe privée'];
export function brochureForOccasion(kind:string,custom?:string){
 switch(kind){
  case 'Mariage':case receptionBirthdayKind:case 'Dégustation':return 'Traiteur';
  case 'Séminaire':return 'Entreprise';
  case 'Cheffe privée':return 'Cheffe privée';
  case 'Autre événement':return custom;
  default:return undefined;
 }
}
export const business:Record<string,string>={
 'Petit-déjeuner Gourmand':'Viennoiseries, confitures, fruits frais, mignardises et boissons.',
 'Petit-déjeuner Vitalité':'Petit-déjeuner Vitalité, jus et boissons chaudes.',
 'Collation':'Pause de 10 h ou 16 h, boissons chaudes et mignardises.',
 'Buffet Raffiné & Créatif':'Buffet à partager, menu mixte et desserts.',
 'Buffet Énergie Gourmande':'Buffet de saison, entrée, plat et dessert.',
 'Menu Vitalité':'Entrée, plat et dessert.',
 'Cocktail apéritif':'Bouchées salées et boissons avec et sans alcool.',
 'Soirée d’excellence':'Bouchées prestige, bar à boissons, entrée, plat et dessert.',
 'Brunch':'Viennoiseries, pains, œufs, salades, fruits, jus et boissons chaudes.',
 'Plateaux repas':'Livraison individuelle avec entrée, plat, dessert et boisson.',
 'Atelier team building':'Préparation et dégustation du repas avec une cheffe.',
 'Concours culinaire':'Challenge culinaire en équipe avec une cheffe.',
 'Show culinaire':'Animation culinaire à préciser.'
};
export function offers(brochure='Traiteur'){
 return brochure==='Traiteur'?formulas:['À définir',...(brochure==='Entreprise'?Object.keys(business):['Murmure','Ivresse','Éclipse','Le Cercle']),'Sur mesure'];
}
const privateMenus:Record<string,string[]>={
 Murmure:['Gaspacho de saison ou carpaccio de concombre','Filet mignon en croûte de tapenade ou pad thaï au poulet','Tartelette aux fruits ou chou craquelin vanille'],
 Ivresse:['Cheesecake salé ou tartare de truite','Dorade sauce vierge ou risotto de volaille et cèpes','Tiramisu citron ou tarte praliné'],
 Éclipse:['Maki de concombre ou œuf parfait à la truffe','Truite mi-cuite ou Saint-Jacques au safran','Macaron vanille framboise ou entremets chocolat'],
};
export function templateText(formula:string){
 if(Object.hasOwn(business,formula))return business[formula];
 if(Object.hasOwn(privateMenus,formula))return [...privateMenus[formula],'Thé glacé ou eau infusée'].join('\n');
 if(formula==='Le Cercle')return 'Menu à domicile entièrement personnalisé avec la cheffe.';
 const cocktail=cocktailFor(formula);
 return formula+(cocktail.mode==='catalog'?' · '+cocktail.groups.map(g=>g.title+' × '+g.included).join(', '):' · Composition, quantités et options à préciser selon le devis.');
}
export function starterPlanned(values:Record<string,string>,fallback?:string){
 return !!values.starter?.trim()||(!starterInFormula(values,fallback)&&values.starterOptionEnabled==='Oui'&&!!values.optionalStarter?.trim())||starterInFormula(values,fallback);
}
export function dossierFields(wedding:boolean,custom:boolean){
 return {road:wedding?road:road.filter(f=>!weddingTimelineIds.includes(f.id)&&f.id!=='tastingDate').map(f=>f.id==='planner'?{...f,label:'Organisation / contact sur place'}:f.id==='welcome'?{...f,label:'Début de prestation ou livraison'}:f),
 culinary:culinary.filter(f=>custom?f.id!=='formula':!f.id.startsWith('custom'))};
}

// Correspondances contrôlées dans le catalogue du Cercle. Les variantes restent à choisir manuellement.
export const pieceLinks:Record<string,string>={
 'Choux fromager':'fiche-12-1',
 'Croissant au saumon':'xlsx-31',
 'Mini bagel saumon et cream cheese':'fiche-15-1',
 'Chips de sarrasin, crème de carotte et noisette':'fiche-10-1',
 'Gaspacho de légumes de saison':'fiche-13-1',
 'Mini croque truffé':'fiche-16-1',
 'Fleur de courgette':'fiche-11-1',
 'Blinis, crème d’Isigny et saumon fumé':'fiche-7-1',
 'Ceviche de dorade, crème de coco et sarrasin':'fiche-9-1',
 'Macaron salé au chèvre frais, saumon et ciboulette':'fiche-14-1',
 'Mini lobster roll':'fiche-17-1',
 'Croustillant de tofu':'xlsx-27',
 'Citronnade':'fiche-2-1','Pamplemoussade':'fiche-3-1','Tarte tatin de légumes de saison':'fiche-25-1','Pissaladière':'xlsx-69','Mini pissaladière':'xlsx-69',
 'Filet mignon de porc en croûte de tapenade':'fiche-27-1','Effiloché de canard, sauce vanille':'xlsx-29',
 'Cookies':'xlsx-22','Spritz Limoncello':'xlsx-43','Mini bao végétarien':'xlsx-47','Pancakes':'xlsx-53','Ratatouille':'xlsx-72',
 'Tartelette chocolat et coco':'xlsx-85','Tartelette ganache praliné':'xlsx-85','Tatin de carotte, feta et curcuma':'xlsx-87',
 'Magret de canard':'fiche-30-1','Sauce miel thym':'fiche-31-1','Sauce vierge':'fiche-26-1','Légumes rôtis de saison':'fiche-29-1',
 'Tiramisu citron meringuée':'fiche-44-2','Tartare de saumon, mangue et herbes':'fiche-24-1',
};
