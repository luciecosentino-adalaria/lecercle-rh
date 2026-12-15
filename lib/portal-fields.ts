export type Field = {id:string; label:string; kind:'text'|'date'|'number'|'time'|'long'|'menu'|'checklist'; required?:boolean};
export const road:Field[]=[
 {id:'date',label:'Date de l’événement',kind:'date',required:true},{id:'place',label:'Lieu de réception',kind:'text',required:true},
 {id:'adults',label:'Adultes',kind:'number'},{id:'children',label:'Enfants',kind:'number'},{id:'providers',label:'Prestataires à table',kind:'number'},
 {id:'planner',label:'Organisation / wedding planner',kind:'text'},{id:'access',label:'Accès, livraison et horaires d’accès',kind:'long'},
 {id:'tableware',label:'Vaisselle choisie',kind:'text'},{id:'linen',label:'Nappage',kind:'text'},{id:'decor',label:'Décoration et installation',kind:'long'},
 {id:'planB',label:'Plan B en cas d’intempéries',kind:'long'},{id:'external',label:'Prestataires et arrivée sur site',kind:'long'},
 {id:'council',label:'Rendez-vous avec Le Cercle',kind:'date'},
 {id:'mairie',label:'Mairie',kind:'time'},{id:'ceremony',label:'Cérémonie',kind:'time'},{id:'photo',label:'Photos',kind:'time'},
 {id:'welcome',label:'Accueil des invités',kind:'time'},{id:'cocktail',label:'Cocktail',kind:'time'},{id:'stationTime',label:'Animation culinaire',kind:'time'},
 {id:'dinner',label:'Passage à table',kind:'time'},{id:'cakeTime',label:'Dessert / gâteau',kind:'time'},{id:'dance',label:'Ouverture de bal',kind:'time'},{id:'night',label:'Bar de nuit',kind:'time'},{id:'brunchTime',label:'Brunch',kind:'time'},
 {id:'notes',label:'Autres détails du déroulé',kind:'long'},
];
export const culinary:Field[]=[
 {id:'formula',label:'Formule du devis',kind:'menu'},
 {id:'bites',label:'Pièces cocktail',kind:'checklist'},{id:'wine',label:'Boissons / cocktail de vin',kind:'text'},{id:'soft',label:'Boissons sans alcool',kind:'text'},
 {id:'station',label:'Animation culinaire',kind:'text'},{id:'starter',label:'Entrée',kind:'text'},{id:'main',label:'Plat',kind:'text'},{id:'sides',label:'Accompagnements',kind:'text'},
 {id:'cheese',label:'Fromages',kind:'text'},{id:'dessert',label:'Dessert',kind:'text'},{id:'brunch',label:'Brunch',kind:'text'},{id:'portions',label:'Quantités et options à préciser',kind:'long'},
 {id:'diet',label:'Besoins alimentaires (sans préciser de noms)',kind:'long'}, 
];
export const allFields=[...road,...culinary];
export const formulas=['À définir','Osmose','Symbiose','Fusion','Infini','Flora','Gaïa','Eden','Brasero Starter','Brasero Premium','Brasero Haut de gamme','Welcome Party','Bars à Food','Brunch Banquet','Brunch Party','Brunch Banquet + Party','Plateau Grazing','Sur mesure'];
export const osmoseBites=['Choux fromager','Mini pissaladière','Croissant au saumon','Focaccia tomate et burrata','Mini burger chèvre pané, miel','Mini bagel saumon et cream cheese','Brochettes de crevettes et combawa','Chips de sarrasin, crème de carotte et noisette','Stick de gaufre de patate douce, fromage frais','Gaspacho de légumes de saison'];
export const suggestions:Record<string,string[]>={station:['Plancha terre / mer','Bar à pâtes dans la meule','Bar à sushis','Bar à œuf parfait','Bar à burgers','Bar à mezzés'],main:['Pad thaï au poulet','Pad thaï aux crevettes','Croustillant de saumon et riz sauvage','Filet de dorade, sauce vierge','Filet mignon de porc en croûte de tapenade','Effiloché de canard, sauce vanille'],starter:['Pissaladière','Tartare de truite, citron caviar','Tarte tatin de légumes de saison','Carpaccio de tomate et burrata, pesto et pignons'],wine:['Vin blanc, sureau et mûres','Vin rosé, hibiscus','Sangria maison'],soft:['Citronnade','Pamplemoussade','Thé glacé pêche','Thé glacé citron','Thé glacé pastèque-passion']};
