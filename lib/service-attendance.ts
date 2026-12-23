const count=(v:string|undefined)=>typeof v==='string'&&/^\d{1,4}$/.test(v.trim())&&Number(v)<=2000?Number(v):undefined;
const referenceCount=(v:number|undefined)=>typeof v==='number'&&Number.isInteger(v)&&v>0&&v<=6000?v:undefined;
export function serviceAttendance(values:Record<string,string>,referenceTotal?:number){
 const adults=count(values.adults),children=count(values.children),providers=count(values.providers);
 const explicitGuests=adults!==undefined&&children!==undefined?adults+children:undefined;
 const explicitMeal=explicitGuests!==undefined&&providers!==undefined?explicitGuests+providers:undefined;
 const mealTotal=count(values.part3),reference=referenceCount(referenceTotal);
 // The manually entered meal total includes the providers seated for dinner.
 // The imported reference, unlike that meal total, describes scheduled guests.
 const base=mealTotal??explicitMeal??reference;
 const mealGuests=mealTotal!==undefined&&mealTotal>=(providers??0)?mealTotal-(providers??0):undefined;
 const receptionBase=mealGuests??explicitGuests??reference;
 const welcomeExtra=count(values.part0),cocktailExtra=count(values.part1);
 return {base,receptionBase,welcomeExtra,cocktailExtra,
  welcomeTotal:receptionBase===undefined?undefined:receptionBase+(welcomeExtra??0),
  cocktailTotal:receptionBase===undefined?undefined:receptionBase+(cocktailExtra??0)};
}
export function serviceExtraText(extra:number,total?:number){
 return '+'+extra+' '+(extra===1?'convive supplémentaire':'convives supplémentaires')+
  (total===undefined?' · total à confirmer':' · '+total+' au total');
}
