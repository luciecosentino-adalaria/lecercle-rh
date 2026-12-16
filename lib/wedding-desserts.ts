// Public Le Cercle wedding brochures: current Traiteur-mariage.pdf pp. 5–7,
// 13–16, 19; legacy Traiteur-mariage-12-2025.pdf pp. 5, 7, 11.
// These are menu labels, not contractual inclusions, prices or production rules.
const choux='Pièce montée de choux et nougatine';
const signature=[choux,'Wedding cake','Nude cake','Pièce montée en macarons','Bar à desserts'];
const alternative=[...signature,'Wedding cake végan vanille et fruits rouges','Wedding cake végan abricot et romarin'];
const brasero=['Ananas rôti et flambé au brasero','Brioche perdue, caramel au beurre salé',choux,'Number cake (sur devis)','Pyramide de macarons (sur devis)'];
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/^menu\s+/,'').replace(/\s+/g,' ');
export function weddingDesserts(formula:string,fallback=''):readonly string[]{
 const chosen=normalize(formula);
 const key=chosen&&chosen!=='a definir'?chosen:normalize(fallback);
 if(['osmose','symbiose','fusion','garrigue','pagnol','marius'].includes(key))return signature;
 if(['flora','gaia','eden'].includes(key))return alternative;
 if(['brasero','brasero starter','brasero premium','brasero haut de gamme'].includes(key))return brasero;
 return [];
}
export function dessertSelection(current:string,options:readonly string[],editingCustom=false){
 return editingCustom||current&&!options.includes(current)?'custom':current?'catalog':'empty';
}
