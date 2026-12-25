import {paymentSteps,validPaymentDate,validQuoteCents,type PaymentId,type paymentOverviewCells} from './dossier-payments';
type Cell=ReturnType<typeof paymentOverviewCells>[number];
type Source={id:string;title:string;signed:boolean;quoteCents?:number;cells:ReadonlyArray<Cell>};
type Installment={dossierId:string;title:string;id:PaymentId;label:string;amountCents:number};
type CalendarInstallment=Installment&{date:string};
const paymentLabels:Record<PaymentId,string>={
 signature:'1er acompte · signature',j60:'2e acompte · J−60',j30:'Solde · J−30',
};
const chronological=(a:Installment,b:Installment)=>a.title.localeCompare(b.title,'fr')||paymentSteps.findIndex(s=>s.id===a.id)-paymentSteps.findIndex(s=>s.id===b.id)||a.dossierId.localeCompare(b.dossierId);
export function outstandingPayments(rows:ReadonlyArray<Source>){
 const dated:CalendarInstallment[]=[], undated:Installment[]=[];
 let missingQuotes=0;
 for(const row of rows){
  if(!row.signed)continue;
  if(!validQuoteCents(row.quoteCents)){missingQuotes++;continue}
  for(const cell of row.cells){
   if(cell.received||!validQuoteCents(cell.amountCents)||cell.amountCents===0)continue;
   const line={dossierId:row.id,title:row.title,id:cell.id,label:paymentLabels[cell.id],amountCents:cell.amountCents};
   if(validPaymentDate(cell.forecastDue))dated.push({...line,date:cell.forecastDue});
   else undated.push(line);
  }
 }
 dated.sort((a,b)=>a.date.localeCompare(b.date)||chronological(a,b));
 undated.sort(chronological);
 const sum=(payments:ReadonlyArray<Installment>)=>payments.reduce((total,row)=>total+row.amountCents,0);
 return {dated,undated,missingQuotes,datedCents:sum(dated),undatedCents:sum(undated)};
}
