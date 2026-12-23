import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
registerHooks({resolve(spec,ctx,next){
 if(spec==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__dossierPhotoTestEnv;',shortCircuit:true};
 if(spec.startsWith('.')&&ctx.parentURL?.startsWith('file:')&&!/\.[a-z0-9]+$/i.test(spec)){
  const ts=new URL(spec+'.ts',ctx.parentURL);
  if(existsSync(fileURLToPath(ts)))return next(ts.href,ctx);
 }
 return next(spec,ctx);
}});
const fixtures={"PNG":"iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAFElEQVR4nGOMmhbAgA0wYRWlkwQAvSQBTI+0u5EAAAAASUVORK5CYII=","JPEG":"/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAGAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCOiiivJPKP/9k=","WEBP":"UklGRjQAAABXRUJQVlA4ICgAAACwAQCdASoIAAYAAUAmJZACdLoABKoAAP6uF/i2kdCp1f1te28MKAAA"};
const source='https://cercle.test';
const id='dossier-fictif';
const org=(method='GET',headers={},body,url=id)=>new Request(source+'/api/traiteur/photo?dossier='+url,{method,headers,body});
const hex=(key)=>Buffer.from(fixtures[key],'base64');

test('formats PNG, JPEG, WebP et plafonds sont vérifiés avant stockage',async()=>{
 const {readDossierPhoto,DOSSIER_PHOTO_MAX_BYTES}= await import('./dossier-photo.ts');
 const types={PNG:'image/png',JPEG:'image/jpeg',WEBP:'image/webp'};
 for(const [key,type] of Object.entries(types)){
  const bytes=hex(key);const data=await readDossierPhoto(org('PUT',{'content-type':type},bytes));
  assert.equal(data.mime,type);assert.deepEqual(Buffer.from(data.bytes),bytes);
 }
 await assert.rejects(readDossierPhoto(org('PUT',{'content-type':'image/svg+xml'},'<svg/>')),{status:415});
 await assert.rejects(readDossierPhoto(org('PUT',{'content-type':'image/jpeg'},hex('PNG'))),{status:400});
 await assert.rejects(readDossierPhoto(org('PUT',{'content-type':'image/png'},hex('PNG').subarray(0,-8))),{status:400});
 await assert.rejects(readDossierPhoto(org('PUT',{'content-type':'image/webp'},new Uint8Array(DOSSIER_PHOTO_MAX_BYTES+1))),{status:413});
 await assert.rejects(readDossierPhoto(org('PUT',{'content-type':'image/png','content-length':String(DOSSIER_PHOTO_MAX_BYTES+1)},hex('PNG'))),{status:413});
 const huge=hex('PNG');huge.writeUInt32BE(5000,16);
 await assert.rejects(readDossierPhoto(org('PUT',{'content-type':'image/png'},huge)),{status:400});
});

test('photo privée: lecture, remplacement, retrait, révocation et protection des versions',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('CREATE TABLE users(id,username,display_name,roles,active); CREATE TABLE sessions(user_id,token,expires_at); CREATE TABLE demo_state(id INTEGER PRIMARY KEY,revision,payload);');
  const putUser=db.prepare('INSERT INTO users VALUES (?,?,?,?,1)');
  const putSession=db.prepare('INSERT INTO sessions VALUES (?,?,?)');
  for(const [key,roles] of [['lead',['Leader expérience']],['other',['Leader expérience']],['staff',['Cuisine']]]){
   putUser.run(key,key,key,JSON.stringify(roles));
   putSession.run(key,key,'2999-01-01T00:00:00Z');
  }
  let payload={catering:[{id,status:'confirmed',ownerId:'lead'}]};
  db.prepare('INSERT INTO demo_state VALUES (1,1,?)').run(JSON.stringify(payload));
  let bumpOnWrite=false;
  globalThis.__dossierPhotoTestEnv={DB:{prepare(sql){
   const op=db.prepare(sql);
   const bound=(values=[])=>({
    first:async()=>op.get(...values),
    run:async()=>{
     if(bumpOnWrite&&sql.startsWith('UPDATE dossier_client_photos')){bumpOnWrite=false;db.exec('UPDATE demo_state SET revision=revision+1');}
     return {meta:op.run(...values)};
    },
   });
   return {...bound(),bind:(...values)=>bound(values.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v))};
  }}};
  const {GET,PUT,DELETE}=await import('../app/api/traiteur/photo/route.ts');
  const lead={Cookie:'session=lead'},write={...lead,Origin:source,'Content-Type':'image/png'};
  assert.equal((await GET(org())).status,401);
  assert.equal((await GET(org('GET',{Cookie:'session=other'}))).status,403);
  assert.equal((await GET(org('GET',{Cookie:'session=staff'}))).status,403);
  assert.equal((await GET(org('GET',{...lead,authorization:'Bearer visiteur'}))).status,403);
  assert.equal((await GET(org('GET',lead, undefined,'dossier-inexistant'))).status,403);
  assert.equal((await PUT(org('PUT',{...write,Origin:'https://ailleurs.test','If-Match':'"absent"'},hex('PNG')))).status,403);
  assert.equal((await PUT(org('PUT',{...write,authorization:'Bearer visiteur','If-Match':'"absent"'},hex('PNG')))).status,403);
  const empty=await GET(org('GET',lead));assert.equal(empty.status,204);assert.equal(empty.headers.get('etag'),'"absent"');
  assert.equal((await PUT(org('PUT',write,hex('PNG')))).status,428);
  const created=await PUT(org('PUT',{...write,'If-Match':'"absent"'},hex('PNG')));
  assert.equal(created.status,204);
  const old=created.headers.get('etag');
  assert.equal((await PUT(org('PUT',{...write,'If-Match':'"absent"'},hex('PNG')))).status,412);
  const stored=await GET(org('GET',lead));
  assert.equal(stored.status,200);assert.equal(stored.headers.get('content-type'),'image/png');assert.match(stored.headers.get('cache-control'),/\bno-store\b/);
  assert.deepEqual(Buffer.from(await stored.arrayBuffer()),hex('PNG'));
  assert.equal((await GET(org('GET',{Cookie:'session=staff'}))).status,403);
  bumpOnWrite=true;
  assert.equal((await PUT(org('PUT',{...write,'If-Match':old},hex('PNG')))).status,412);
  const replaced=await PUT(org('PUT',{...write,'If-Match':old,'Content-Type':'image/webp'},hex('WEBP')));
  assert.equal(replaced.status,204);const version=replaced.headers.get('etag');assert.notEqual(version,old);
  assert.equal((await DELETE(org('DELETE',{...write,'If-Match':old}))).status,412);
  const removed=await DELETE(org('DELETE',{...write,'If-Match':version}));
  assert.equal(removed.status,204);const tombstone=removed.headers.get('etag');
  assert.equal(db.prepare('SELECT bytes FROM dossier_client_photos').get().bytes,null);
  assert.equal((await GET(org('GET',lead))).headers.get('etag'),tombstone);
  assert.equal((await PUT(org('PUT',{...write,'If-Match':tombstone},hex('PNG')))).status,204);
  assert.equal(db.prepare('SELECT payload FROM demo_state').get().payload,JSON.stringify(payload),'la photo ne touche pas le roadbook partagé');
  const {digestKey}=await import('./portal.ts');
  const raw='ExampleSyntheticToken1';
  const stranger='UnrelatedSyntheticKey1';
  assert.equal(raw.length,22);assert.equal(stranger.length,22);
  payload={catering:[
   {id,status:'draft',ownerId:'lead',names:['Fictif','Test'],values:{date:'2030-12-01',dessert:'Wedding cake ou nude cake'},keys:{a:{digest:await digestKey(raw),expires:'2999-01-01T00:00:00Z'}}},
   {id:'autre-dossier',status:'draft',ownerId:'other',names:['Autre','Test'],values:{date:'2030-12-01',dessert:'Nude cake'},keys:{a:{digest:await digestKey(stranger),expires:'2999-01-01T00:00:00Z'}}},
  ]};
  const saveDossierFixture=()=>db.prepare('UPDATE demo_state SET payload=?,revision=revision+1').run(JSON.stringify(payload));
  saveDossierFixture();
  const client={Authorization:'Bearer '+raw};
  const inspiration=(method='GET',headers={},body)=>org(method,headers,body,id+'&usage=inspiration-dessert');
  const guestEmpty=await GET(inspiration('GET',client));
  assert.equal(guestEmpty.status,204);
  assert.match(guestEmpty.headers.get('vary'),/Authorization/i);
  assert.equal((await GET(inspiration('GET',{Authorization:'Bearer '+stranger}))).status,403);
  assert.equal((await GET(inspiration('GET',{...lead,Authorization:'Bearer TokenInvalide'}))).status,403);
  const added=await PUT(inspiration('PUT',{...client,Origin:source,'Content-Type':'image/png','If-Match':'"absent"'},hex('PNG')));
  assert.equal(added.status,204);
  const staffPhoto=await GET(inspiration('GET',lead));
  assert.equal(staffPhoto.status,200);
  assert.deepEqual(Buffer.from(await staffPhoto.arrayBuffer()),hex('PNG'));
  assert.equal((await GET(inspiration('GET',{Cookie:'session=other'}))).status,403);
  assert.equal((await GET(org('GET',client))).status,403);
  const receptionPhoto=(usage,method='GET',headers={},body)=>org(method,headers,body,id+'&usage='+usage);
  const plan='implantation-salle', decoration='inspiration-deco-table';
  const clientUpload={...client,Origin:source,'Content-Type':'image/png','If-Match':'"absent"'};
  const planSaved=await PUT(receptionPhoto(plan,'PUT',clientUpload,hex('PNG')));
  assert.equal(planSaved.status,204);
  assert.equal((await GET(receptionPhoto(decoration,'GET',client))).status,204,'la photo de table est distincte du plan de salle');
  const decorSaved=await PUT(receptionPhoto(decoration,'PUT',{...clientUpload,'Content-Type':'image/webp'},hex('WEBP')));
  assert.equal(decorSaved.status,204);
  for(const [usage,format] of [[plan,'PNG'],[decoration,'WEBP']]){
   const storedReception=await GET(receptionPhoto(usage,'GET',lead));
   assert.equal(storedReception.status,200);
   assert.deepEqual(Buffer.from(await storedReception.arrayBuffer()),hex(format));
   assert.equal((await GET(receptionPhoto(usage,'GET',{Authorization:'Bearer '+stranger}))).status,403);
   assert.equal((await GET(receptionPhoto(usage,'GET',{Cookie:'session=other'}))).status,403);
   assert.equal((await GET(receptionPhoto(usage,'GET'))).status,401);
  }
  assert.equal((await GET(receptionPhoto('implantation-inexistante','GET',client))).status,404);
  payload.catering[0].status='confirmed';saveDossierFixture();
  assert.equal((await DELETE(inspiration('DELETE',{...client,Origin:source,'If-Match':added.headers.get('etag')}))).status,409);
  assert.equal((await DELETE(receptionPhoto(plan,'DELETE',{...client,Origin:source,'If-Match':planSaved.headers.get('etag')}))).status,409);
  assert.equal((await GET(receptionPhoto(decoration,'GET',client))).status,200,'la lecture reste possible après validation');
  payload.catering[0].values.dessert='Pièce montée de choux';saveDossierFixture();
  assert.equal((await GET(inspiration('GET',client))).status,409);
  payload={catering:[{id,status:'archived',ownerId:'lead'}]};
  db.prepare('UPDATE demo_state SET payload=?,revision=revision+1').run(JSON.stringify(payload));
  assert.equal((await GET(org('GET',lead))).status,403);
 }finally{db.close();delete globalThis.__dossierPhotoTestEnv}
});
