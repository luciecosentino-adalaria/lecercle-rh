export const ACCOUNT_ROLES=['Équipier','Cuisine','Leader expérience','Logistique',"Responsable d'atelier",'Paie','Responsable'] as const;

export function cleanRoles(input:unknown):string[]{
  if(!Array.isArray(input))return [];
  return [...new Set(input.filter((r):r is string=>typeof r==='string'&&ACCOUNT_ROLES.some(role=>role===r)))];
}

export function addAccountRole(existing:unknown,requested:unknown):string[]|null{
  if(!Array.isArray(existing)||!existing.every(r=>typeof r==='string')||!cleanRoles([requested]).length)return null;
  return [...new Set([...existing,requested as string])];
}
