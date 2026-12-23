export const tablewareOptions=['Vintage','Blanche','Location extérieure'] as const;
export type TablewareOption=typeof tablewareOptions[number];
export const tableCounts=[
 ['rectangularTableCount','Nombre de tables rectangulaires','Tables rectangulaires'],
 ['round160TableCount','Nombre de tables rondes Ø 160 cm','Tables rondes Ø 160 cm'],
 ['round180TableCount','Nombre de tables rondes Ø 180 cm','Tables rondes Ø 180 cm'],
] as const;
export const receptionWarnings=[
 'Vous avez prévu des bougies pour réchauffer l’ambiance ? Pensez à les placer dans des soliflores qui retiennent la cire et protègent les nappes. Si de la cire tache une nappe, celle-ci sera facturée 70 € TTC. Merci d’y penser lors de la mise en place !',
 'Notre équipe peut vous donner un coup de main pour mettre en place les éléments simples de votre décoration. Les créations faites maison étant souvent fragiles, nous ne les installons pas. Pour qu’elles soient manipulées avec le soin qu’elles méritent, pensez à confier leur mise en place à un proche ou à votre décorateur.',
] as const;
export const receptionPhotoUsages={
 'implantation-salle':'Croquis ou photo de l’implantation de la salle',
 'inspiration-deco-table':'Photo d’inspiration pour la décoration de table',
} as const;
export const receptionRowFields=['tablewareChoices','tableware',...tableCounts.map(([id])=>id),'linen','decor'];
export function canonicalTableware(raw:string){
 const selected=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(selected.some(x=>!tablewareOptions.some(option=>option===x)))throw Error('Choix de vaisselle invalide.');
 return tablewareOptions.filter(x=>selected.includes(x)).join('\n');
}
export function tablewareSummary(v:Record<string,string>){
 return [v.tablewareChoices?.trim().replaceAll('\n',', '),v.tableware?.trim()&&'Ancienne saisie : '+v.tableware.trim()].filter(Boolean).join('\n');
}
export function tablesSummary(v:Record<string,string>){
 return [...tableCounts.flatMap(([id,,label])=>v[id]?.trim()?[label+' : '+v[id].trim()]:[]),
  v.linen?.trim()&&'Ancienne saisie (nappage) : '+v.linen.trim()].filter(Boolean).join('\n');
}
