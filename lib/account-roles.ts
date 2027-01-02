export const OPERATIONS_ROLES=['Serveur','Maître d’hôtel','Cuisine','Logistique'] as const;
export const ACCOUNT_ROLES=[...OPERATIONS_ROLES,'Leader expérience','Leader Home',"Responsable d'atelier",'Paie','Responsable'] as const;

export function cleanRoles(input:unknown):string[]{
  if(!Array.isArray(input))return [];
  const roles=[...new Set(input.filter((r):r is string=>typeof r==='string'&&ACCOUNT_ROLES.some(role=>role===r)))];
  return roles.includes('Leader Home')&&roles.length!==1?[]:roles;
}

export function accountRoleOptions(existing:readonly string[],username:string):string[]{
  const options:string[]=[...ACCOUNT_ROLES];
  if(username==='lucie'&&existing.includes('Responsable'))options.push('Webmaster');
  return options.filter(role=>!existing.includes(role)&&!existing.includes('Leader Home')&&(role!=='Leader Home'||!existing.length));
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
  if(roles.includes('Leader Home')&&roles.length!==1)return null;
  return roles.some(role=>OPERATIONS_ROLES.some(metier=>metier===role))?roles.filter(role=>role!=='Équipier'):roles;
}

// Leader Home is deliberately a separate, least-privilege account.
export function accountIsLeaderHome(roles:readonly string[]):boolean{
  return roles.includes('Leader Home');
}
export function validAccountUsername(username:string):boolean{
  if(/^[a-z0-9._-]{3,50}$/.test(username))return true;
  return username.length<=254&&/^[a-z0-9][a-z0-9._+-]{0,63}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(username);
}
// Deny by default, including new API endpoints. Directory edits never include
// dossier association or event-specific access codes.
export function leaderHomeRequestAllowed(req:Request):boolean{
  const path=new URL(req.url).pathname.replace(/\/$/,'');
  const method=req.method.toUpperCase();
  if(path==='/api/me'||path==='/api/leader-home')return method==='GET';
  if(path==='/api/account-password')return method==='POST';
  if(path==='/api/traiteur/lieux')return ['GET','POST'].includes(method)&&!new URL(req.url).searchParams.has('dossier');
  if(path==='/api/traiteur/lieux/photo')return ['GET','PUT','DELETE'].includes(method);
  return false;
}

// The administrative role is distinct from the user’s operational métiers.
export function accountCanViewAllMissions(roles:readonly string[]):boolean{
  return roles.includes('Responsable')||roles.includes('Webmaster');
}
