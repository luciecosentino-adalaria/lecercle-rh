export const paymentSteps=[{id:'signature',label:'À la signature',share:30,days:0},{id:'j60',label:'À J−60',share:40,days:60},{id:'j30',label:'À J−30',share:30,days:30}] as const;
export type PaymentId=typeof paymentSteps[number]['id'];
export type PaymentState={signatureDate?:string;received:Partial<Record<PaymentId,{date?:string}>>};
export const dateParis=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export function validPaymentDate(x:unknown):x is string{
 return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x&&x>='2000-01-01'&&x<='2199-12-31';
}
function beforeDate(date:string,days:number){
 const d=new Date(date);d.setUTCDate(d.getUTCDate()-days);return d.toISOString().slice(0,10);
}
export function paymentSchedule(value:PaymentState,eventDate:string,today:string){
 return paymentSteps.map(step=>{
  const due=step.days?(validPaymentDate(eventDate)?beforeDate(eventDate,step.days):undefined):value.signatureDate;
  const beforeSignature=Boolean(due&&value.signatureDate&&due<value.signatureDate);
  const receipt=value.received[step.id];
  const status=receipt?'Reçu':!due||!value.signatureDate||beforeSignature?'À vérifier':due<today?'En retard':due===today?'À échéance aujourd’hui':'À venir';
  return {...step,due,beforeSignature,receipt,status};
 });
}
export function changePayment(before:PaymentState,cmd:unknown,today:string,hasSignature:boolean):PaymentState|null{
 if(!cmd||typeof cmd!=='object'||Array.isArray(cmd))return null;
 const x=cmd as Record<string,unknown>, date=x.date;
 const keys=Object.keys(x), dateOk=date===''||validPaymentDate(date)&&date<=today;
 if(x.type==='signature'&&keys.length===2&&dateOk&&hasSignature){
  const next={received:before.received};return date?{...next,signatureDate:date as string}:next;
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
