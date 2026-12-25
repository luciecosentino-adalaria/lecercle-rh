export const bookDateMinYear=2020;
export const bookDateMaxYear=2100;
export const bookDateHelp='Format JJ/MM/AAAA, par exemple 15/05/2027.';
export const bookDateError='Saisis une date réelle au format JJ/MM/AAAA, avec une année à quatre chiffres entre 2020 et 2100.';
export function validBookDate(iso:string){
 return /^\d{4}-\d{2}-\d{2}$/.test(iso)
  &&iso>=bookDateMinYear+'-01-01'&&iso<=bookDateMaxYear+'-12-31'
  &&Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso;
}
export function parseBookDate(input:string){
 const match=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input.trim());
 if(!match)return '';
 const iso=match[3]+'-'+match[2]+'-'+match[1];
 return validBookDate(iso)?iso:'';
}
