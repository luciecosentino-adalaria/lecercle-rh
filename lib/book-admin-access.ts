import {currentUser} from './auth';
import {accountCanAdminCatering} from './account-roles';
export const adminHeaders={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
export const adminJson=(value:unknown,status=200)=>Response.json(value,{status,headers:adminHeaders});
export async function bookAdminAccess(req:Request,write=false){
 if(req.headers.has('authorization')||req.headers.get('sec-fetch-site')==='cross-site'||(write&&req.headers.get('origin')!==new URL(req.url).origin))return false;
 const user=await currentUser(req);
 return !!user&&accountCanAdminCatering(user.username,user.roles);
}
