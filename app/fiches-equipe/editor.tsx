'use client';
import type {Fiche} from '../../lib/fiches-equipe';

export const blankFiche=():Fiche=>({id:'',page:1,title:'',category:'',yield:'',prepTime:'',ingredients:[{type:'ingredient',name:'',quantity:'',unit:'',comment:''}],steps:[{kind:'step',text:''}],ovenNotes:[],reviewNotes:[]});

export function FicheEditor({draft,items,busy,setDraft,onSave,onCancel}:{draft:Fiche;items:Fiche[];busy:boolean;setDraft:(x:Fiche)=>void;onSave:()=>void;onCancel:()=>void}){
 const ingredient=(index:number,patch:Partial<Fiche['ingredients'][number]>)=>setDraft({...draft,ingredients:draft.ingredients.map((x,i)=>i===index?{...x,...patch}:x)});
 const step=(index:number,patch:Partial<Fiche['steps'][number]>)=>setDraft({...draft,steps:draft.steps.map((x,i)=>i===index?{...x,...patch}:x)});
 const candidates=items.filter(x=>x.id!==draft.id).sort((a,b)=>a.title.localeCompare(b.title,'fr'));
 return <form className="panel" style={{marginTop:20}} onSubmit={e=>{e.preventDefault();onSave()}}>
  <h2>{draft.id?'Modifier la fiche':'Créer une fiche'}</h2>
  <fieldset disabled={busy}>
   <div className="grid2">
    {(['title','category','yield','prepTime'] as const).map((key,i)=><label className="field" key={key}>{['Titre','Catégorie','Rendement (ex. 24 pièces)','Temps de préparation'][i]}<input required={key==='title'} maxLength={[150,90,130,130][i]} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}
   </div>
   <h3>Ingrédients</h3>
   {draft.ingredients.map((x,i)=><fieldset key={i} style={{marginBlock:8}}><legend>Ligne {i+1}</legend>
    <div className="grid2">
     <label className="field">Type<select value={x.type} onChange={e=>ingredient(i,{type:e.target.value,homemade:e.target.value==='section'?undefined:x.homemade,recipeId:e.target.value==='section'?undefined:x.recipeId})}><option value="ingredient">Ingrédient</option><option value="section">Titre de partie</option></select></label>
     <label className="field">Nom<input maxLength={250} value={x.name} onChange={e=>ingredient(i,{name:e.target.value})}/></label>
     {x.type!=='section'&&<>{(['quantity','unit','comment'] as const).map((key,k)=><label className="field" key={key}>{['Quantité','Unité','Commentaire'][k]}<input maxLength={[80,90,450][k]} value={x[key]} onChange={e=>ingredient(i,{[key]:e.target.value})}/></label>)}
      <label><input type="checkbox" checked={!!x.homemade} onChange={e=>ingredient(i,{homemade:e.target.checked,recipeId:e.target.checked?x.recipeId:undefined})}/> Fait maison</label>
      {x.homemade&&<label className="field">Recette maison liée<select value={x.recipeId||''} onChange={e=>ingredient(i,{recipeId:e.target.value||undefined})}><option value="">Fiche à créer ou à lier</option>{candidates.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}</select></label>}</>}
    </div>
    <button type="button" onClick={()=>setDraft({...draft,ingredients:draft.ingredients.filter((_,k)=>k!==i)})}>Retirer la ligne {i+1}</button>
   </fieldset>)}
   <button type="button" disabled={draft.ingredients.length>=100} onClick={()=>setDraft({...draft,ingredients:[...draft.ingredients,blankFiche().ingredients[0]]})}>Ajouter une ligne d’ingrédient</button>
   <h3>Étapes</h3>
   {draft.steps.map((x,i)=><fieldset key={i} style={{marginBlock:8}}><legend>Étape {i+1}</legend>
    <label className="field">Type d’étape<select value={x.kind} onChange={e=>step(i,{kind:e.target.value})}><option value="step">Instruction</option><option value="section">Titre de partie</option></select></label>
    <label className="field">Texte<textarea maxLength={1000} rows={2} value={x.text} onChange={e=>step(i,{text:e.target.value})}/></label>
    <button type="button" onClick={()=>setDraft({...draft,steps:draft.steps.filter((_,k)=>k!==i)})}>Retirer l’étape {i+1}</button>
   </fieldset>)}
   <button type="button" disabled={draft.steps.length>=100} onClick={()=>setDraft({...draft,steps:[...draft.steps,blankFiche().steps[0]]})}>Ajouter une étape</button>
   {(['ovenNotes','reviewNotes'] as const).map((key,i)=><label className="field" key={key}>{i?'Points à vérifier':'Notes de cuisson'} (une note par ligne)<textarea rows={3} value={draft[key].join('\n')} onChange={e=>setDraft({...draft,[key]:e.target.value.split('\n')})}/></label>)}
   <div className="actions"><button className="primary" type="submit">Enregistrer la fiche</button><button type="button" onClick={onCancel}>Annuler</button></div>
  </fieldset>
 </form>
}
