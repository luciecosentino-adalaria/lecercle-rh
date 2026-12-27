import {hasPaymentTracking,type PortalState} from './portal';
import {dateParis,paymentEventDate,paymentOverviewCells,paymentQuoteLocks,type PaymentState} from './dossier-payments';
type RecordRow={payload:string;dossier_id?:string;version?:number};
export function paymentSnapshotRows(state:PortalState,records:ReadonlyArray<RecordRow>){
 const payments=new Map(records.map(r=>[r.dossier_id,r]));
 const today=dateParis();
 const rows=(state.catering??[]).filter(d=>hasPaymentTracking(state,d)).map(d=>{
  const eventDate=paymentEventDate(state.events,d);
  const raw=payments.get(d.id);
  const value:PaymentState=raw?JSON.parse(raw.payload):{received:{}};
  const cells=paymentOverviewCells(value,eventDate,today,!!d.signedAt);
  return {id:d.id,version:raw?.version??0,title:d.displayTitle||d.title||d.planningSource?.title||d.names.filter(Boolean).join(' & ')||'Prestation',eventDate,signed:!!d.signedAt,quoteCents:value.quoteCents,finalQuoteCents:value.finalQuoteCents,quoteLocked:paymentQuoteLocks(value).estimate,cells};
 });
 return {today,rows};
}
