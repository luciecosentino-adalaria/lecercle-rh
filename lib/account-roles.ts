export const ACCOUNT_ROLES=['Équipier','Cuisine','Leader expérience','Logistique',"Responsable d'atelier",'Paie','Responsable'] as const;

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
  return username==='lucie'&&roles.includes('Responsable')&&roles.includes('Webmaster')
    ? roles.filter(role=>role!=='Responsable')
    : roles.filter(role=>role!=='Webmaster');
}

export function accountCanAdminCatering(username:string,roles:readonly string[]):boolean{
  return roles.includes('Responsable')&&(username.toLowerCase()==='geoffroy'||(username==='lucie'&&roles.includes('Webmaster')));
}

export function addAccountRoles(existing:unknown,requested:unknown,username:string):string[]|null{
  if(!Array.isArray(existing)||!existing.every(r=>typeof r==='string')||!Array.isArray(requested)||!requested.length||requested.length>ACCOUNT_ROLES.length+1)return null;
  if(!requested.every(role=>role==='Webmaster'?username==='lucie'&&existing.includes('Responsable'):cleanRoles([role]).length===1))return null;
  return [...new Set([...existing,...requested])];
}
