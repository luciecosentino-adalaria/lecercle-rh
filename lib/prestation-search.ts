type SearchDossier={displayTitle?:string;title?:string;names:readonly string[];values:Record<string,string>;planningSource?:{title?:string;dates?:readonly string[]}};
const normalize=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
export function dossierSearchTerms(query:string){return normalize(query).split(' ').filter(Boolean)}
export function dossierCalendarDates(d:SearchDossier):string[]{
 const planned=(d.planningSource?.dates??[]).filter(date=>dayPattern.test(date));
 return planned.length?planned:d.values.date?[d.values.date]:[];
}
export function dossierCalendarMonth(d:SearchDossier):string|undefined{
 const dates=dossierCalendarDates(d).filter(date=>dayPattern.test(date)).sort();
 return dates[0]?.slice(0,7);
}
export function matchesDossierSearch(d:SearchDossier,terms:readonly string[],formatDate:(day:string)=>string):boolean{
 if(!terms.length)return true;
 const dates=[d.values.date,...dossierCalendarDates(d)].filter(date=>dayPattern.test(date));
 const haystack=normalize([d.displayTitle,d.title,d.planningSource?.title,...d.names,d.values.place,...dates.flatMap(date=>[date,date.split('-').reverse().join('/'),formatDate(date)])].join(' '));
 return terms.every(term=>haystack.includes(term));
}
