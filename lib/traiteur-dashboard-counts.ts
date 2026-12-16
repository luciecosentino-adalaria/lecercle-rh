type CountsDossier={id:string;status:string;tasting?:boolean;laboBirthday?:boolean;occasion?:string;title?:string;values:Record<string,string>;planningSource?:{title?:string;dates?:string[];formula?:string}};
const folded=(v:string|undefined)=>(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export function upcomingDossierCounts(dossiers:readonly CountsDossier[],today:string){
 let weddings=0,brunches=0;
 const seen=new Set<string>();
 for(const d of dossiers){
  if(seen.has(d.id)||d.status==='archived'||d.tasting||d.laboBirthday)continue;
  const dates=[d.values.date,...(d.planningSource?.dates??[])].filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x||''));
  if(!dates.some(x=>x>=today))continue;
  seen.add(d.id);
  const title=folded(d.planningSource?.title||d.title);
  const kind=folded(d.occasion);
  const typedBrunch=[kind,title,folded(d.values.formula),folded(d.planningSource?.formula)].some(v=>/^brunch\b/.test(v));
  if(kind==='mariage'||!kind&&(/^mariage\b/.test(title)||!d.title&&!typedBrunch))weddings++;
  if(typedBrunch||/^\d{2}:\d{2}$/.test(d.values.brunchTime||'')||/^\d{1,4}$/.test(d.values.part6||'')&&Number(d.values.part6)>0||(/\S/.test(d.values.brunch||'')&&!/^(?:non\b|aucun\b|pas de\b|sans\b|a confirmer\b|a definir\b|non renseigne\b|[-–—]+$)/.test(folded(d.values.brunch))))brunches++;
 }
 return {weddings,brunches};
}
