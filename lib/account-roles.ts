export const OPERATIONS_ROLES=['Serveur','Maître d’hôtel','Cuisine','Logistique'] as const;
export const ACCOUNT_ROLES=[...OPERATIONS_ROLES,'Leader expérience',"Responsable d'atelier",'Paie','Responsable'] as const;

export function cleanRoles(input:unknown):string[]{
  if(!Array.isArray(input))return [];
  return [...new Set(input.filter((r):r is string=>typeof r==='string'&&ACCOUNT_ROLES.some(role=>role===r)))];
}

export function accountRoleOptions(existing:readonly string[],username:string):string[]{
  const options:string[]=[...ACCOUNT_ROLES];
  if(username==='lucie'&&existing.includes('Responsable'))options.push('Webmaster');
  return options.filter(role=>!existing.includes(role));
}

export function visibleAccountRoles(roles:readonly string[],username:string):string[]{
  const webmaster=username==='lucie'&&roles.includes('Responsable')&&roles.includes('Webmaster');
  const visible=roles.filter(role=>role!=='Équipier'&&role!==(webmaster?'Responsable':'Webmaster'));
  return visible.length||!roles.includes('Équipier')?visible:['Métier à préciser'];
}

export function accountCanAdminCatering(username:string,roles:readonly string[]):boolean{
  return roles.includes('Responsable')&&(username.toLowerCase()==='geoffroy'||(username==='lucie'&&roles.includes('Webmaster')));
}

export function addAccountRoles(existing:unknown,requested:unknown,username:string):string[]|null{
  if(!Array.isArray(existing)||!existing.every(r=>typeof r==='string')||!Array.isArray(requested)||!requested.length||requested.length>ACCOUNT_ROLES.length+1)return null;
  if(!requested.every(role=>role==='Webmaster'?username==='lucie'&&existing.includes('Responsable'):cleanRoles([role]).length===1))return null;
  const roles=[...new Set<string>([...existing,...requested])];
  return roles.some(role=>OPERATIONS_ROLES.some(metier=>metier===role))?roles.filter(role=>role!=='Équipier'):roles;
}
