import {backupFormula} from './backup-template-key.ts';
import {serviceAttendance} from './service-attendance.ts';

type DossierHeading = {
 values:Record<string,string>;
 guestSource?:{total?:number};
 planningSource?:{guests?:number;formula?:string};
 custom?:boolean;
 tasting?:boolean;
 laboBirthday?:boolean;
};

export function dossierHeadingDetails(d:DossierHeading){
 const total=serviceAttendance(d.values,d.guestSource?.total??d.planningSource?.guests).base;
 const guests=total!==undefined&&total>0
  ? new Intl.NumberFormat('fr-FR').format(total)+(total===1?' convive':' convives')
  : 'Nombre de convives à préciser';
 const formula=d.tasting||d.laboBirthday?'':(d.custom&&d.values.customTitle?.trim())||backupFormula(d);
 return [guests,formula==='À définir'?'Formule à préciser':formula].filter(Boolean);
}
