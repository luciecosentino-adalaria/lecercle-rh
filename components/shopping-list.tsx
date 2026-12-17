'use client';
import {useEffect,useState} from 'react';
import type {ShoppingList as List} from '../lib/shopping-list';
import './shopping-list.css';

type Snapshot={event:string;date:string;goAt:string;list:List};
const quantity=new Intl.NumberFormat('fr-FR',{maximumSignificantDigits:6});
const date=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'});

export default function ShoppingList(){
 const [snapshot,setSnapshot]=useState<Snapshot>(),[error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  const id=new URLSearchParams(location.search).get('prestation')??'';
  fetch('/api/liste-courses?prestation='+encodeURIComponent(id),{cache:'no-store',signal:controller.signal})
   .then(async r=>{
    if(!r.ok){const response=await r.json() as {error?:string};throw Error(response.error||'Liste indisponible.');}
    setSnapshot(await r.json() as Snapshot);
   }).catch((e:Error)=>{if(!controller.signal.aborted)setError(e.message)});
  return ()=>controller.abort();
 },[]);
 const table=(title:string,rows:List['ingredients'])=><section>
  <h2>{title}</h2>
  {!rows.length?<p>Aucun besoin calculé dans cette section.</p>:<table>
   <thead><tr><th>Produit</th><th>Quantité</th><th>Unité</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.label+'|'+row.unit}><td>{row.label}</td><td>{quantity.format(row.quantity)}</td><td>{row.unit}</td></tr>)}</tbody>
  </table>}
 </section>;
 return <main className="shopping-list">
  <nav aria-label="Actions" className="shopping-actions"><a href="/?vue=production">Retour à Production</a>{snapshot&&<button type="button" onClick={()=>window.print()}>Imprimer</button>}</nav>
  <h1>Liste de courses</h1>
  {error?<p role="alert">{error}</p>:!snapshot?<p role="status">Chargement…</p>:<>
   <p><strong>{snapshot.event}</strong> · {date.format(new Date(snapshot.date+'T12:00:00Z'))}</p>
   <p>Besoins bruts du plan validé le {date.format(new Date(snapshot.goAt))}. Stock et achats déjà effectués à déduire.</p>
   {snapshot.list.review.length>0&&<section className="shopping-review">
    <h2>Quantités à vérifier</h2>
    <p>Les besoins ci-dessous peuvent être incomplets tant que ces points restent ouverts.</p>
    <ul>{snapshot.list.review.map((row,i)=><li key={i}><strong>{row.item}</strong> · {row.piece}. {row.detail}</li>)}</ul>
   </section>}
   {table('Ingrédients pour le labo',snapshot.list.ingredients)}
   {table('Produits achetés prêts à servir',snapshot.list.purchases)}
  </>}
 </main>;
}
