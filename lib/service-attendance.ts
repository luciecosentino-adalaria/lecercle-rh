const count=(v:string|undefined)=>typeof v==='string'&&/^\d{1,4}$/.test(v.trim())&&Number(v)<=2000?Number(v):undefined;
const referenceCount=(v:number|undefined)=>typeof v==='number'&&Number.isInteger(v)&&v>0&&v<=6000?v:undefined;
export function serviceAttendance(values:Record<string,string>,referenceTotal?:number){
 const adults=count(values.adults),children=count(values.children),providers=count(values.providers);
 const explicit=adults!==undefined&&children!==undefined&&providers!==undefined?adults+children+providers:undefined;
 const base=count(values.part3)??explicit??referenceCount(referenceTotal);
 const welcomeExtra=count(values.part0),cocktailExtra=count(values.part1);
 return {base,welcomeExtra,cocktailExtra,welcomeTotal:base===undefined?undefined:base+(welcomeExtra??0),
  cocktailTotal:base===undefined?undefined:base+(cocktailExtra??0)};
}
export function serviceExtraText(extra:number,total?:number){
 return '+'+extra+' '+(extra===1?'convive supplémentaire':'convives supplémentaires')+
  (total===undefined?' · total à confirmer':' · '+total+' au total');
}
