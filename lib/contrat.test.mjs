import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
registerHooks({resolve(s,c,n){if(c.parentURL?.includes('/lib/') && ['./model','./portal-fields','./contrat'].includes(s))return n(s+'.ts',c);return n(s,c);}});
const {initialState}=await import('./model.ts');
const {view,applyPortal}=await import('./portal.ts');
const {createContract,renderContract}=await import('./contrat.ts');
const {cleanFiches}=await import('./fiches-equipe.ts');
const admin={siteAdmin:true,key:'owner',label:'Le Cercle',admin:true,staff:true}, staff={key:'e',label:'Équipe',admin:false,staff:true}, details={provider:'Le Cercle test',siret:'12345678901234',providerAddress:'1 rue Fictive',providerContact:'contact@example.test',clients:'Héloïse et André',clientAddress:'2 rue Fictive',clientEmail:'m@example.test',quoteRef:'DEVIS TEST 001',quoteDate:'2026-12-01',termsRef:'CGV édition test 2026',price:'12 000,50',payments:'Acompte selon échéancier accepté.',conditions:'Conditions validées avec les clients. '.repeat(27),confirmed:true};
test('contrat PDF figé, données vérifiées, droits admin seuls',()=>{
 const values={date:'2027-01-19',place:'Château fictif',adults:'50',welcome:'16:00',dinner:'19:30',formula:'Osmose',main:'Dorade',diet:'Note non diffusée',notes:'Note interne'};
 assert.throws(()=>createContract(values,{...details,confirmed:false},'Admin',1),/confirme/i);
 const c=createContract(values,details,'Admin',1);
 assert.equal(c.terms.price,'12000,50');
 assert(!JSON.stringify(c.data).includes('Note interne'));assert(!JSON.stringify(c.data).includes('Note non diffusée'));
 const pdf=Buffer.from(renderContract(c));assert(pdf.subarray(0,8).toString().startsWith('%PDF-1.4'));assert(pdf.equals(Buffer.from(renderContract(c))));
 let state={...initialState(),catering:[{id:'uno',rev:1,names:['Héloïse','André'],values,locks:[],status:'confirmed',keys:{},events:[],proposals:[],accord:{}}]};
 const client={key:'uno:a',label:'Héloïse',caseId:'uno',slot:'a',staff:false,admin:false};
 const action={type:'contract',id:'uno',rev:1,details};
 assert.throws(()=>applyPortal(state,action,client),/administrateur/);assert.throws(()=>applyPortal(state,action,staff),/lecture seule/);
 state=applyPortal(state,action,admin).state;
 assert.equal(state.catering[0].contracts.length,1);assert(!JSON.stringify(view(state,client)).includes('12000,50'));assert(!JSON.stringify(view(state,staff)).includes('12000,50'));
 assert.equal(view(state,admin).dossiers[0].contracts[0].serial,1);
});
test('les fiches conservent leurs données opérationnelles et pas les coûts',()=>{
 const items=[{id:'fiche-42-1',title:'Macarons',page:42,category:'Pâtisserie',yield:'50 coques',prepTime:null,ingredients:[{name:'Sucre',quantity:'150',unit:'gr',costEUR:3}],steps:[{number:1,text:'Tamiser'}],ovenNotes:{title:'Cuisson',lines:['145 °C']},reviewNotes:[],margin:100}];
 const fiches=cleanFiches(items);assert.equal(fiches[0].ingredients[0].quantity,'150');assert.equal(fiches[0].ovenNotes[0],'145 °C');assert(!JSON.stringify(fiches).includes('costEUR'));assert(!JSON.stringify(fiches).includes('margin'));
});
