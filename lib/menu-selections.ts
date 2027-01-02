import {chouxDessert,dessertBar,entremetsDessert} from './book-details.ts';

// Source : plaquette Traiteur 2026–2027 du Cercle, p. 5–8, 11, 13–16 et 19–27.
// Les suppléments restent soumis au devis ; aucune tarification n'est calculée ici.
export const menuSelectionLabels = {
 station:'Animations culinaires', brunch:'Brunch', snackChoices:'Choix du snacking de nuit', optionalStarter:'Entrée à choisir', optionalAmuse:'Mise en bouche à choisir', main:'Plat', sides:'Accompagnements', optionalMain:'Plats supplémentaires · sur devis', optionalSides:'Accompagnements supplémentaires · sur devis', dessert:'Dessert',
 welcomeFountains:'Fontaines d’accueil', wine:'Fontaine de cocktail de vin',
 soft:'Boissons sans alcool', extraFountains:'Fontaines en option',
 cocktailSoftChoices:'Softs fournis par Le Cercle', drinkOptions:'Boissons en option', wineColours:'Couleurs de vin au cocktail', dinnerWineColours:'Couleurs de vin au repas',
} as const;
export type MenuSelectionField=keyof typeof menuSelectionLabels;
export type SelectionGroup={label:string; items:readonly string[]; limit?:number};
export type MenuSelection={mode:'catalog';groups:SelectionGroup[];notice?:string}|{mode:'free'|'none';notice:string};
const group=(label:string,items:readonly string[],limit?:number):SelectionGroup=>({label,items,limit});
const catalog=(...groups:SelectionGroup[]):MenuSelection=>({mode:'catalog',groups});
const none=(notice='Pas de choix distinct dans cette formule.'):MenuSelection=>({mode:'none',notice});
const free=(notice='Renseignez uniquement les choix convenus au devis, un par ligne.'):MenuSelection=>({mode:'free',notice});
const classic={
 Osmose:['Pad thaï au poulet','Pad thaï aux crevettes','Croustillant de saumon et riz sauvage','Filet de dorade, sauce vierge','Filet mignon de porc en croûte de tapenade','Effiloché de canard, sauce vanille'],
 Symbiose:['Assortiment de ravioles maison','Filet de truite, sauce acidulée au soja','Filet de dorade, sauce vierge','Filet mignon de porc en croûte de tapenade','Magret de canard, sauce miel et thym de garrigue'],
 Fusion:['Tataki de bœuf aux saveurs thaï','Assortiment de ravioles de saison','Magret de canard, sauce aux cèpes','Filet de poisson frais, sauce vierge','Saint-Jacques snackée avec corail'],
} as const;
const brasero={
 'Brasero Starter':{tier:'Osmose',items:['Poulet mariné au brasero','Filet de truite au brasero']},
 'Brasero Premium':{tier:'Symbiose',items:['Saumon au brasero','Dorade au brasero','Magret de canard au brasero','Entrecôte au brasero']},
 'Brasero Haut de gamme':{tier:'Fusion',items:['Côte de bœuf au brasero','Filet entier de poisson au brasero']},
} as const;
const flora=['Roulé fleuri de courgette','Mini-tatins d’oignons','Patates douces confites panées au sésame noir','Maki de concombre, vinaigrette mousse au citron','Mini-burgers véganes','Crème de petits pois aux herbes, œuf parfait et sarrasin kasha soufflé','Risotto de saison','Pad thaï végan','Mini-hot-dogs végétariens','Bourguignon de champignons'];
const vegetal=['Trio de ravioles véganes, sauce aux herbes','Tataki de patates douces panées au sésame noir','Crémeux à la truffe, œuf parfait et fricassée de champignons de saison'];
// Repas alternatifs : la carte végétale comprend des plats avec des œufs et/ou des produits laitiers.
export function alternativeMealOptions(diet:string):readonly string[]{
 if(diet==='Végétarien')return [...new Set([...vegetal,...flora])];
 if(diet==='Végan')return [...vegetal,...flora].filter(label=>/végan/i.test(label));
 return [];
}
export function optionalMealSelection(id:'optionalMain'|'optionalSides',formula:string,base=''):MenuSelection{
 const selected=new Set(selectionLines(base));
 if(id==='optionalSides')return catalog(group('Garnitures supplémentaires · sur devis',commonSides.filter(x=>!selected.has(x))));
 const main=menuSelectionFor('main',formula);
 const included=new Set(main.mode==='catalog'?main.groups.flatMap(g=>g.items):[]);
 const groups:SelectionGroup[]=[];
 const used=new Set([...included,...selected]);
 for(const [label,items] of [
  ...Object.entries(classic),
  ...Object.entries(brasero).map(([name,card])=>[name,card.items] as const),
  ['Carte végétale · Flora',flora],['Carte végétale · Gaïa / Eden',vegetal]
 ] as [string,readonly string[]][]){
  const remaining=items.filter(x=>!used.has(x));remaining.forEach(x=>used.add(x));
  if(remaining.length)groups.push(group(label+' · sur devis',remaining));
 }
 return {mode:'catalog',groups,notice:'Demandes hors formule, à confirmer au devis. Les quantités sont à répartir avant le GO.'};
}
// Garnitures des deux listes Traiteur (Signature et Brasero), partagées entre les formules.
const commonSides=['Haricots verts en persillade légère','Riz délicatement étuvé','Légumes rôtis de saison','Écrasé de pomme de terre truffé','Écrasé de pomme de terre à l’huile d’olive','Écrasé de patate douce','Ratatouille','Pommes de terre grenailles','Légumes grillés'];
// Plaquette Traiteur, p. 6, 10, 14 et 16. Les granités du trou normand sont à part.
export const starterOptions=[
 'Pissaladière','Tartare de truite, citron caviar','Tarte tatin de légumes de saison','Carpaccio de tomate et burrata, pesto et pignons',
 'Duo de finger de foie gras, pain d’épice et mangue, brioche et figue de Solliès',
 'Mosaïque de concombre, mousse blanche et truite fumée, citron caviar',
 'Tartare de saumon, mangue, herbes fraîches et sauce acidulée',
 'Couronne de quinoa, crumble d’olives noires et tomates séchées (végan)',
 'Gaufres de patate douce, guacamole, fromage frais et salade fraîcheur (végétarien)',
 'Cheesecake salé au melon et aux herbes (végétarien)',
] as const;
export const amuseOptions=['Œuf parfait truffé','Raviole du moment','Granité tomate-basilic'] as const;
const desserts=['Wedding cake','Nude cake','Pièce montée en macarons',entremetsDessert,dessertBar,'Candy Bar'];
const teas=['Pêche','Citron','Pamplemousse','Violette','Vanille','Pastèque','Passion'].map(x=>'Thé glacé · '+x);
const wineCocktails=['Vin blanc, sureau et mûres','Vin rosé, hibiscus','Sangria maison','Vin chaud'];
const extraFountains=[
 group('Cocktails',['Fontaine de Spritz','Fontaine de mojito','Fontaine de Mule','Fontaine de soupe de champagne','Fontaine de punch exotique','Fontaine de punch framboise']),
 group('Softs',['Fontaine de thé glacé pêche','Fontaine de thé glacé citron','Fontaine de thé glacé violette','Fontaine de thé glacé pastèque','Fontaine de citronnade supplémentaire']),
 group('Mocktails',['Fontaine de virgin piña colada','Fontaine de virgin mojito classique','Fontaine de virgin mojito fraise']),
];
const extras=['Eau plate','Eau gazeuse','Thé et café','Softs','Champagne avec alcool','Champagne sans alcool','Bar à bières','Tireuse à bière','Bar à cocktails','Bar de nuit'];
const signatureBars=['Plancha terre / mer','Bar à pâtes dans la meule','Bar à sushis','Bar à burgers','Bar à œuf parfait','Bar à jambon','Bar à saucisson','Bar à mezzés','Bar tomates et burrata'];
const veggieBars=['Bar à sushis','Bar à macarons','Bar à burgers','Bar à gnocchis'];
const braseroBars=['Mini cheeseburger au brasero','Brochette de chorizo','Figatelli','Gambas','Saint-Jacques au brasero','Poulpe'];
const savouryBars=['Bar à pizzas','Bar à burgers','Bar à ceviche','Bar à hot-dogs','Bar à charcuteries et fromages','Bar tomates et burrata','Bar terre et mer','Bar à pâtes dans la meule','Bar à sushis'];
// Plaquette Traiteur, p. 23 (et carte des Bars à Food pour le Party).
const brunchSavoury=['Bagel de saison','Avocado toast','Duo de gaspachos en fontaine','Œuf façon meurette','Assortiment de croissants fourrés','Planches de charcuteries et de fromages'];
const brunchSweet=['Brioche perdue','Assortiment de pains, confitures et beurre','Plateaux de fruits coupés','Cake au citron glacé','Gaufres gourmandes et pancakes','Assortiment de cakes','Tartelette de saison'];
export const isBrunchFormula=(formula:string)=>['Brunch Banquet','Brunch Party','Brunch Banquet + Party'].includes(formula);
export const brunchFormula=(formula:string,brunchType?:string)=>isBrunchFormula(formula)?formula:isBrunchFormula(brunchType||'')?brunchType!:'';
const sweetBars=['Bar à macarons','Bar à gaufres','Bar à pancakes','Bar à bonbons','Bar à glaces et fruits frais'];
const braseroShowOptions=['Show brasero Starter','Show brasero Premium','Show brasero Haut de gamme'];
const tastingsBars=[...new Set([...signatureBars,...veggieBars,...braseroBars,...braseroShowOptions,...savouryBars,...sweetBars])];
export function animationsFor(formula:string,custom=false,tasting=false):MenuSelection {
 if(tasting)return catalog(group('Toutes les animations de la plaquette Traiteur',tastingsBars));
 if(custom||formula==='Infini'||formula==='Sur mesure')return free('Indiquez les animations confirmées au devis.');
 if(['Osmose','Symbiose','Fusion'].includes(formula)){
  const limit=['Osmose','Symbiose','Fusion'].indexOf(formula)+1;
  return {mode:'catalog',groups:[group('Shows culinaires Signature',signatureBars,limit),group('Show brasero · sur devis',braseroShowOptions)],notice:'Les suppléments et l’ajout d’un show brasero restent à confirmer au devis.'};
 }
 if(['Flora','Gaïa','Eden'].includes(formula)){
  const limit=['Flora','Gaïa','Eden'].indexOf(formula)+1;
  return catalog(group('Shows culinaires de la carte végétale',formula==='Eden'?[...veggieBars,'Bar à mezzés']:veggieBars,limit));
 }
 if(Object.hasOwn(brasero,formula)){
  const limit=Object.keys(brasero).indexOf(formula)+1;
  return catalog(group('Ateliers culinaires au brasero',braseroBars,limit));
 }
 if(formula==='Welcome Party')return catalog(group('Show salé',['Bar à pizzas','Bar à burgers'],1),group('Show sucré',['Bar à gaufres','Bar à macarons','Bar à glaces et fruits frais'],1));
 if(formula==='Bars à Food')return {mode:'catalog',groups:[group('Bars salés',savouryBars),group('Bars sucrés',sweetBars)],notice:'Au moins un bar salé et un bar sucré. Bar à Food supplémentaire : +18 € / pers., à confirmer au devis.'};
 if(['Brunch Party','Brunch Banquet + Party'].includes(formula))return catalog(group('Bars à food du brunch · 2 au choix',[...savouryBars,...sweetBars]));
 if(['Brunch Banquet','Plateau Grazing'].includes(formula))return none('Pas de bar distinct dans cette formule. Les animations sur devis restent dans « Brunch et précisions ».');
 return free(!formula||formula==='À définir'?'La liste à cocher apparaîtra une fois la formule du devis renseignée.':'Pas de liste de bars propre à cette formule dans la plaquette Traiteur. Indiquez les animations convenues au devis.');
}
const other=['Welcome Party','Bars à Food','Brunch Banquet','Brunch Party','Brunch Banquet + Party','Plateau Grazing'];
export const isMenuSelectionField=(id:string):id is MenuSelectionField=>Object.hasOwn(menuSelectionLabels,id);
export const selectionLines=(value:string)=>[...new Set(value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];

const tastingFormulas=[...Object.keys(classic),...Object.keys(brasero),'Flora','Gaïa','Eden','Welcome Party','Bars à Food'];
const tastingMenuFields=new Set<MenuSelectionField>(['main','dessert']);
export function menuSelectionFor(id:MenuSelectionField,formula:string,custom=false,tasting=false):MenuSelection {
 if(id==='snackChoices')return {mode:'catalog',groups:[
  group('Froid',['Club sandwichs terre et mer','Cakes salés','Brochettes de fromage','Brochettes de charcuterie','Brochettes végétariennes']),
  group('Chaud',['Mini hot-dogs et sauces','Croque-monsieur','Cornets de frites de patate douce','Potatoes']),
 ],notice:'À partir de 50 personnes. Choisissez du froid, du chaud ou les deux.'};
 if(id==='brunch'){
  if(!isBrunchFormula(formula))return free('Indiquez les précisions convenues, ou choisissez un type de brunch pour afficher la liste.');
  const groups:SelectionGroup[]=[];
  if(formula!=='Brunch Party')groups.push(group('Banquet · salé',brunchSavoury,4),group('Banquet · sucré',brunchSweet,5));
  if(formula!=='Brunch Banquet')groups.push(group('Brunch Party · bars à food',[...savouryBars,...sweetBars],2));
  groups.push(group('Boissons du brunch',['Fontaine de jus d’orange','Fontaine de thé glacé','Café et thé','Bar à rosé']));
  return catalog(...groups);
 }
 if(id==='optionalMain'||id==='optionalSides')return optionalMealSelection(id,formula);
 if(id==='optionalStarter')return catalog(group('Toutes les entrées de la plaquette',starterOptions));
 if(id==='optionalAmuse')return catalog(group('Toutes les mises en bouche de la plaquette',amuseOptions));
 if(id==='cocktailSoftChoices')return catalog(group('Boissons sans alcool au cocktail',['Eau plate','Eau gazeuse','Coca','Coca zéro','Jus de fruits','Ice Tea','Autres']));
 if(id==='drinkOptions')return catalog(group('Boissons',[...extras,...(formula==='Welcome Party'?['Bar à rosé','Bar à Spritz']:formula.startsWith('Brunch')?['Bar à rosé']:[])]));
 if(id==='sides'){
  const limit=tasting||custom?undefined:['Osmose','Flora'].includes(formula)?2:Object.hasOwn(brasero,formula)?1:undefined;
  return catalog(group('Accompagnements',commonSides,limit));
 }
 if(id==='station')return animationsFor(formula,custom,tasting);
 if(tasting&&tastingMenuFields.has(id)){
  const items=[...new Set(tastingFormulas.flatMap(option=>{const card=menuSelectionFor(id,option);return card.mode==='catalog'?card.groups.flatMap(section=>section.items):[];}))];
  return catalog(group('Carte complète pour la dégustation',items));
 }
 if(id==='welcomeFountains')return catalog(group('Fontaines d’accueil',['Citronnade','Thé glacé']));
 // A tasting has no signed formula: show the whole fountain card, with no
 // formula limits, even on a historical dossier carrying an old formula.
 if(tasting&&id==='wine')return catalog(group('Cocktails de vin à déguster',wineCocktails));
 if(tasting&&id==='soft')return catalog(group('Fontaines sans alcool à déguster',['Citronnade','Pamplemoussade',...teas,'Thé glacé','Détox']));
 if(tasting&&id==='extraFountains')return {mode:'catalog',groups:extraFountains};
 if(id==='wineColours'||id==='dinnerWineColours')return catalog(group('Couleurs de vin',['Blanc','Rosé','Rouge']));
 if(custom||formula==='Infini'||formula==='Sur mesure')return free();
 if(!formula||formula==='À définir')return free('La liste à cocher apparaîtra une fois la formule du devis renseignée. Les notes déjà saisies restent visibles.');
 const tradition=Object.hasOwn(classic,formula)?formula as keyof typeof classic:undefined;
 const grill=Object.hasOwn(brasero,formula)?brasero[formula as keyof typeof brasero]:undefined;
 const veg=['Flora','Gaïa','Eden'].includes(formula);
 const reception=!!tradition||!!grill||veg;
 if(!reception&&!other.includes(formula))return free();
 switch(id){
  case 'main':
   if(tradition)return catalog(group('Plat de la formule',classic[tradition],1));
   if(grill)return catalog(group('Au brasero',grill.items),group('Alternative classique',classic[grill.tier]));
   if(veg)return catalog(group(formula==='Flora'?'Buffet végétal':'Repas végétal à l’assiette',formula==='Flora'?flora:vegetal,1));
   return none('Pas de plat séparé dans cette formule. Les stands ou pièces restent dans leur rubrique.');
  case 'dessert':
   if(grill)return catalog(group('Dessert du brasero',['Ananas rôti et flambé au brasero','Brioche perdue, caramel au beurre salé',chouxDessert],1),group('Sur devis',['Number cake','Pièce montée en macarons',entremetsDessert]));
   if(reception)return catalog(group('Dessert prévu dans la formule',[chouxDessert]),group('Alternatives et options · si prévues au devis',veg?[...desserts,'Wedding cake végan vanille et fruits rouges','Wedding cake végan abricot et romarin']:desserts));
   if(formula==='Welcome Party')return catalog(group('Show sucré',['Bar à gaufres','Bar à macarons'],1),group('Options · si prévues au devis',['Bar à glaces et fruits frais','Candy Bar']));
   if(formula==='Bars à Food')return catalog(group('Bar sucré',['Bar à macarons','Bar à gaufres','Bar à pancakes','Bar à bonbons','Bar à glaces et fruits frais']));
   return none('Pour ce format, les choix sucrés sont renseignés dans la rubrique Brunch.');
  case 'wine':
   return reception?catalog(group('Cocktail de vin · cocktail d’honneur',wineCocktails,1)):none('Pas de cocktail de vin inclus dans cette formule.');
  case 'soft':
   if(formula==='Welcome Party')return catalog(group('Fontaines sans alcool',['Thé glacé','Détox'],2));
   if(formula.startsWith('Brunch'))return catalog(group('Boissons du brunch',['Café','Thé']));
   return reception?catalog(group('Fontaine sans alcool · cocktail d’honneur',['Citronnade','Pamplemoussade',...teas],1)):none('Pas de boisson incluse à cocher dans cette rubrique.');
  case 'extraFountains':return {mode:'catalog',groups:extraFountains};
 }
}

// Le mode libre concerne les cartes sur devis. Une ancienne valeur peut être
// conservée ou retirée (par exemple quand la formule change), jamais réintroduite hors carte.
export function allowedMenuSelection(id:MenuSelectionField,formula:string,value:string,previous:string,custom=false,tasting=false){
 const menu=menuSelectionFor(id,formula,custom,tasting);
 if(menu.mode==='free'||(id==='sides'&&(custom||['Sur mesure','Infini'].includes(formula))))return true;
 const allowed=new Set(selectionLines(previous));
 if(menu.mode==='catalog')for(const section of menu.groups)for(const item of section.items)allowed.add(item);
 return selectionLines(value).every(item=>allowed.has(item));
}
