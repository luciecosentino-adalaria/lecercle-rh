import {hasPaymentTracking,type PortalState} from './portal';
import {outstandingPayments} from './payment-expected-calendar';
import {appointmentTypes,compareAppointments,normalizeAppointments,type AppointmentRow,type ManagementCalendar} from './dossier-appointments';
export type AppointmentRecord={dossier_id:string;version:number;updated_at:string;payload:string};
export function managementCalendar(state:PortalState,today:string,paymentRows:Parameters<typeof outstandingPayments>[0],records:ReadonlyArray<AppointmentRecord>):ManagementCalendar{
 const expected=outstandingPayments(paymentRows);
 const dossiers=new Map((state.catering??[]).filter(d=>hasPaymentTracking(state,d)).map(d=>[d.id,d]));
 const rows:AppointmentRow[]=records.flatMap(record=>{
  const dossier=dossiers.get(record.dossier_id);
  if(!dossier)return [];
  const dates=normalizeAppointments(JSON.parse(record.payload));
  if(!dates)throw Error('Rendez-vous illisibles.');
  const title=dossier.displayTitle||dossier.title||dossier.planningSource?.title||dossier.names.filter(Boolean).join(' & ')||'Prestation';
  return appointmentTypes.flatMap(kind=>dates[kind.id].date?[{...dates[kind.id],kind:kind.id,dossierId:dossier.id,title,version:record.version,updatedAt:record.updated_at}]:[]);
 }).sort(compareAppointments);
 return {today,appointments:rows,payments:expected.dated,undatedPayments:expected.undated.length,missingQuotes:expected.missingQuotes};
}
