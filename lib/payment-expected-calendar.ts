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
const icalText=(value:string)=>value.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[,;]/g,'\\$&');
function foldLine(line:string){
 const encoder=new TextEncoder();
 let folded='', octets=0;
 for(const value of line){
  const n=encoder.encode(value).length;
  if(octets+n>75){folded+='\r\n ';octets=1}
  folded+=value;
  octets+=n;
 }
 return folded;
}
export function expectedPaymentsIcs(payments:ReadonlyArray<CalendarInstallment>,now=new Date()){
 const stamp=now.toISOString().replace(/[-:]|\.\d{3}/g,'');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Le Cercle Project//Book - Paiements//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Paiements attendus'];
 for(const row of payments){
  if(!validPaymentDate(row.date))continue;
  lines.push('BEGIN:VEVENT',
   'UID:paiement-'+encodeURIComponent(row.dossierId)+'-'+row.id+'@lecercle-project.com',
   'DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+row.date.replaceAll('-',''),
   'SUMMARY:'+icalText('Paiement attendu : '+paymentLabels[row.id]),
   'DESCRIPTION:'+icalText('Consulter Book → Administration Traiteur → Vue d’ensemble des paiements.'),
   'CLASS:PRIVATE','TRANSP:TRANSPARENT','END:VEVENT');
 }
 lines.push('END:VCALENDAR');
 return lines.map(foldLine).join('\r\n')+'\r\n';
}
