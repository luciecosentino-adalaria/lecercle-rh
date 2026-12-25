export const paymentSteps=[{id:'signature',label:'À la signature',share:30,days:0},{id:'j60',label:'À J−60',share:40,days:60},{id:'j30',label:'À J−30',share:30,days:30}] as const;
export type PaymentId=typeof paymentSteps[number]['id'];
export type PaymentState={signatureDate?:string;quoteCents?:number;finalQuoteCents?:number;received:Partial<Record<PaymentId,{date?:string}>>};
export const dateParis=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export function validPaymentDate(x:unknown):x is string{
 return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x&&x>='2000-01-01'&&x<='2199-12-31';
}
// The current linked event controls its schedule. Never fall back to the
// imported calendar snapshot, which can retain a previous date after a move.
export function paymentEventDate(
 events:ReadonlyArray<{id:string;date?:string}>,
 dossier:{eventId?:string;linkedEventId?:string;values:{date?:string}},
){
 const {eventId,linkedEventId}=dossier;
 const confirmedEvent=eventId?events.find(e=>e.id===eventId):undefined;
 const linkedEvent=linkedEventId?events.find(e=>e.id===linkedEventId):undefined;
 const date=eventId||linkedEventId?(confirmedEvent??linkedEvent)?.date:dossier.values.date;
 return validPaymentDate(date)?date:'';
}
function beforeDate(date:string,days:number){
 // Date-only inputs and UTC arithmetic count calendar days across DST.
 const d=new Date(date);d.setUTCDate(d.getUTCDate()-days);return d.toISOString().slice(0,10);
}
export function paymentSchedule(value:PaymentState,eventDate:string,today:string,hasSignature=validPaymentDate(value.signatureDate)){
 return paymentSteps.map(step=>{
  const due=step.days?(validPaymentDate(eventDate)?beforeDate(eventDate,step.days):undefined):value.signatureDate;
  const beforeSignature=Boolean(due&&value.signatureDate&&due<value.signatureDate);
  const receipt=value.received[step.id];
  // Le premier acompte est exigible à la signature, même si sa date exacte manque.
  const status=receipt?'Reçu':step.id==='signature'&&hasSignature?'En retard':!due||!value.signatureDate||beforeSignature?'À vérifier':due<today?'En retard':due===today?'À échéance aujourd’hui':'À venir';
  return {...step,due,beforeSignature,receipt,status};
 });
}
export function paymentQuoteLocks(value:PaymentState){
 return {
  estimate:value.quoteCents!==undefined&&(value.finalQuoteCents!==undefined||paymentSteps.some(step=>!!value.received[step.id])),
  final:value.quoteCents===undefined||!!value.received.j30,
 };
}
export function changePayment(before:PaymentState,cmd:unknown,today:string,hasSignature:boolean):PaymentState|null{
 if(!cmd||typeof cmd!=='object'||Array.isArray(cmd))return null;
 const x=cmd as Record<string,unknown>, date=x.date;
 const keys=Object.keys(x), dateOk=date===''||validPaymentDate(date)&&date<=today;
 if(x.type==='signature'&&keys.length===2&&dateOk&&hasSignature){
  const next={...before,signatureDate:undefined};return date?{...next,signatureDate:date as string}:next;
 }
 if(x.type==='quote'&&keys.length===2&&keys.includes('cents')&&(x.cents===null||validQuoteCents(x.cents))){
  if(paymentQuoteLocks(before).estimate)return null;
  return {...before,quoteCents:x.cents??undefined};
 }
 if(x.type==='finalQuote'&&keys.length===2&&keys.includes('cents')&&(x.cents===null||validQuoteCents(x.cents))){
  if(paymentQuoteLocks(before).final)return null;
  return {...before,finalQuoteCents:x.cents??undefined};
 }
 const id=paymentSteps.find(s=>s.id===x.id)?.id;if(!id)return null;
 if(x.type==='receive'&&keys.length===3&&dateOk)return {...before,received:{...before.received,[id]:date?{date:date as string}:{} }};
 if(x.type==='revoke'&&keys.length===2&&before.received[id]){
  const received={...before.received};delete received[id];return {...before,received};
 }
 return null;
}

export const paymentWarningDays=7;
export function paymentTraffic(row:ReturnType<typeof paymentSchedule>[number],today:string){
 if(row.status==='Reçu')return {tone:'green',label:'Reçu'} as const;
 if(row.status==='À vérifier')return {tone:'gray',label:'À vérifier'} as const;
 if(row.status==='En retard')return {tone:'red',label:'En retard'} as const;
 if(row.status==='À échéance aujourd’hui')return {tone:'orange',label:'Aujourd’hui'} as const;
 if(row.due&&row.due<=beforeDate(today,-paymentWarningDays))return {tone:'orange',label:'Échéance proche'} as const;
 return {tone:'green',label:'Dans les temps'} as const;
}

export function validQuoteCents(value:unknown):value is number{
 return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=999_999_999;
}
export function parseQuoteCents(value:string):number|null|undefined{
 const trimmed=value.trim();
 if(!trimmed)return null;
 const match=trimmed.match(/^(\d{1,7}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,2})(?:[,.](\d{1,2}))?$/);
 if(!match)return undefined;
 const cents=Number(match[1].replace(/\s/g,''))*100+Number((match[2]||'').padEnd(2,'0'));
 return validQuoteCents(cents)?cents:undefined;
}
const euro=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'});
export const formatPaymentEuros=(cents:number)=>euro.format(cents/100);
export const paymentInputValue=(cents?:number)=>cents===undefined?'':(cents/100).toFixed(2).replace('.',',');
export function paymentAmounts(cents?:number,finalCents?:number){
 if(!validQuoteCents(cents))return undefined;
 const first=Math.round(cents*30/100),second=Math.round(cents*40/100);
 const balance=(validQuoteCents(finalCents)?finalCents:cents)-first-second;
 return {signature:first,j60:second,j30:Math.max(0,balance),creditCents:Math.max(0,-balance)};
}
export function paymentOverviewCells(value:PaymentState,eventDate:string,today:string,hasSignature:boolean){
 const amounts=paymentAmounts(value.quoteCents,value.finalQuoteCents);
 return paymentSchedule(hasSignature?value:{received:value.received},eventDate,today,hasSignature).map(row=>({
  id:row.id,due:row.due,received:!!row.receipt,receivedDate:row.receipt?.date,
  dueConfirmed:hasSignature&&validPaymentDate(value.signatureDate)&&validPaymentDate(row.due)&&!row.beforeSignature,
  forecastDue:hasSignature&&validPaymentDate(row.due)&&!row.beforeSignature?row.due:undefined,
  amountCents:amounts?.[row.id],
  creditCents:row.id==='j30'?amounts?.creditCents:undefined,
  ...paymentTraffic(row,today),
  ...(row.id==='j30'&&!row.receipt&&amounts?.j30===0&&value.finalQuoteCents!==undefined
    ?(amounts.creditCents>0?{tone:'gray',label:'Écart à régulariser'} as const:{tone:'green',label:'Aucun solde à encaisser'} as const):{}),
 }));
}
type Totals={expected:number;received:number;outstanding:number;count:number};
const emptyTotals=():Totals=>({expected:0,received:0,outstanding:0,count:0});
export function paymentMonthlyForecast(rows:ReadonlyArray<{signed:boolean;quoteCents?:number;cells:ReturnType<typeof paymentOverviewCells>}>){
 const months=new Map<string,Totals>(), undated=emptyTotals();
 let missingQuotes=0,unsigned=0;
 for(const row of rows){
  if(!row.signed){unsigned++;continue}
  if(!validQuoteCents(row.quoteCents)){missingQuotes++;continue}
  for(const cell of row.cells){
   if(cell.amountCents===undefined)continue;
   const key=cell.forecastDue?.slice(0,7);
   const totals=key?(months.get(key)??emptyTotals()):undated;
   totals.count++;totals.expected+=cell.amountCents;
   if(cell.received)totals.received+=cell.amountCents;
   else totals.outstanding+=cell.amountCents;
   if(key)months.set(key,totals);
  }
 }
 return {months:Array.from(months,([month,totals])=>({month,...totals})).sort((a,b)=>a.month.localeCompare(b.month)),undated,missingQuotes,unsigned};
}
