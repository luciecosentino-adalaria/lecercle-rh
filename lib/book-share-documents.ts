// Fixed catalogue slots. The actual brochure must be selected by an admin.
export const brochureSlots=[
 ['traiteur-fr','Traiteur · Français (avec tarifs)'],['traiteur-en','Traiteur · English (with prices)'],
 ['traiteur-fr-sans','Traiteur · Français (sans tarifs)'],['traiteur-en-sans','Traiteur · English (without prices)'],
 ['entreprise-fr','Entreprise · Français'],['entreprise-en','Entreprise · English'],
 ['prive-fr','Cheffe privée · Français (avec tarifs)'],['prive-en','Private Chef · English (with prices)'],
 ['prive-fr-sans','Cheffe privée · Français (sans tarifs)'],['prive-en-sans','Private Chef · English (without prices)'],
] as const;
export type BrochureSlot=typeof brochureSlots[number][0];
export const validBrochureSlot=(id:unknown):id is BrochureSlot=>brochureSlots.some(x=>x[0]===id);
export const publicFrenchBrochure='https://lecercle-project.com/wp-content/uploads/2025/12/Traiteur-mariage-12-2025.pdf';
export const brochurePrefix='admin-brochures/';
export function whatsappBrochureLink(url?:string){
 const text='Bonjour, voici la plaquette Le Cercle Project.'+(url?'\n'+url:'');
 return 'https://wa.me/?text='+encodeURIComponent(text);
}
