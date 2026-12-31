import {env} from 'cloudflare:workers';
import {currentUser,hashPassword,verifyPassword,clearedSessionCookieHeader} from '../../../lib/auth';

// A signed-in person may change only their own password, proving knowledge
// of the current one. No user ID or role is accepted from the browser.
export async function POST(req:Request){
  if(req.headers.get('origin')!==new URL(req.url).origin)return Response.json({error:'Origine de la demande invalide.'},{status:403});
  const user=await currentUser(req);
  if(!user)return Response.json({error:'Connectez-vous à nouveau.'},{status:401});
  try{
    const body=await req.json() as {currentPassword?:unknown;newPassword?:unknown};
    const old=body.currentPassword,next=body.newPassword;
    if(typeof old!=='string'||!old||old.length>200||typeof next!=='string'||next.length<12||next.length>200||old===next)return Response.json({error:'Choisissez un nouveau mot de passe différent, de 12 caractères minimum.'},{status:400});
    const row=await env.DB.prepare('SELECT password_hash FROM users WHERE id=? AND active=1').bind(user.id).first<{password_hash:string}>();
    if(!row||!await verifyPassword(old,row.password_hash))return Response.json({error:'Mot de passe actuel incorrect.'},{status:403});
    const hash=await hashPassword(next);
    // Both statements are a D1 transaction. Revoke sessions only when this
    // particular update succeeded (the freshly generated hash is unique).
    const [updated]=await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash=? WHERE id=? AND active=1 AND password_hash=?').bind(hash,user.id,row.password_hash),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM users WHERE id=? AND password_hash=?)').bind(user.id,user.id,hash),
    ]);
    if(updated.meta.changes!==1)return Response.json({error:'Le compte a changé entre-temps. Reconnectez-vous.'},{status:409});
    return Response.json({ok:true},{headers:{'Set-Cookie':clearedSessionCookieHeader(),'Cache-Control':'no-store'}});
  }catch{return Response.json({error:'Modification impossible.'},{status:400});}
}
