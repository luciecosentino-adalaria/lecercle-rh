'use client';
import {useEffect,useId,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {venueFieldVisible,venueOverviewSections,venueOperationsSections,zoneFields,type FieldSpec,type VenueValues} from '../../lib/reception-venue-fields';
import {effectiveVenueCode,generalPhotoGroup,newVenue,photoSlots,venueFields,venueMapLinks,venueNameKey,withStandardVenueZones,type ReceptionVenue,type VenueZone} from '../../lib/reception-venues';
import DossierClientPhoto from './dossier-client-photo';

type Summary={id:string;name:string};
type EventCode={code:string|null;version:string};
type Reply={error?:string;canEdit?:boolean;venues?:Summary[];venue?:ReceptionVenue|null;linkedVenueId?:string|null;eventCode?:EventCode|null;canEditCode?:boolean};
const endpoint='/api/traiteur/lieux';
const message=(error:unknown)=>error instanceof Error?error.message:'Le répertoire des lieux est indisponible.';
async function request(path='',options:RequestInit={}){
 const response=await fetch(endpoint+path,{cache:'no-store',credentials:'same-origin',...options});
 const data=await response.json() as Reply;
 if(!response.ok)throw Error(data.error||'Le répertoire des lieux est indisponible.');
 return data;
}
const sort=(items:Summary[])=>[...items].sort((a,b)=>a.name.localeCompare(b.name,'fr'));
const withVenue=(items:Summary[],venue:ReceptionVenue)=>sort([...items.filter(x=>x.id!==venue.id),{id:venue.id,name:venue.name}]);
const path=(params:Record<string,string>)=>'?'+new URLSearchParams(params);
const json={'Content-Type':'application/json'};

function Gallery({id,group,title,editable}:{id:string;group:string;title:string;editable:boolean}){
 const [open,setOpen]=useState(false),[slots,setSlots]=useState<number[]|null>(null),[fault,setFault]=useState(''),[refresh,setRefresh]=useState(0);
 const src=endpoint+'/photo'+path({lieu:id,zone:group});
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  void (async()=>{
   try{
    const res=await fetch(src+'&gallery=1',{cache:'no-store',signal:controller.signal});
    if(!res.ok)throw Error('Galerie temporairement indisponible.');
    const data=await res.json() as {slots:number[]};
    if(!controller.signal.aborted){setSlots(data.slots);setFault('');}
   }catch(e){if(!controller.signal.aborted)setFault(message(e))}
  })();
  return ()=>controller.abort();
 },[src,open,refresh]);
 const next=editable&&slots?photoSlots.find(x=>!slots.includes(x)):undefined;
 return <details className="pc-venue-gallery" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>{title}{slots?.length?' ('+slots.length+')':''}</summary>
  {open&&<>
   {fault&&<p role="alert">{fault} <button type="button" onClick={()=>setRefresh(x=>x+1)}>Réessayer</button></p>}
   {!slots&&!fault&&<p role="status">Chargement de la galerie…</p>}
   {slots&&!slots.length&&!editable&&<p>Aucune photo.</p>}
   <div className="pc-venue-gallery-grid">
    {photoSlots.filter(slot=>slots?.includes(slot)||slot===next).map(slot=><DossierClientPhoto key={slot} title={slot===next?'Ajouter une photo':'Photo '+slot} description="" editable={editable}
     initiallyOpen={slot!==next} source={src+'&slot='+slot} onChange={()=>setRefresh(x=>x+1)}/>)}
   </div>
   {editable&&slots&&!next&&<p className="pc-note">6 photos au maximum dans cette galerie.</p>}
  </>}
 </details>;
}
function EditableFields({specs,values,change}:{specs:FieldSpec[];values:VenueValues;change:(key:string,value:string)=>void}){
 return <div className="pc-grid">{specs.filter(f=>venueFieldVisible(f,values)).map(f=>{
  const value=values[f.key]??'';
  if(f.kind==='check'){
   const items=value.split('\n');
   return <fieldset key={f.key} className="pc-field full pc-bites"><legend>{f.label}</legend><div className="pc-checks">{f.options?.map(option=><label key={option}><input type="checkbox" checked={items.includes(option)}
    onChange={e=>change(f.key,(e.target.checked?[...items.filter(Boolean),option]:items.filter(x=>x!==option)).join('\n'))}/>{option}</label>)}</div></fieldset>;
  }
  return <label key={f.key} className={'pc-field'+(f.kind==='note'?' full':'')}>{f.label}
   {f.kind==='choice'?<select value={value} onChange={e=>change(f.key,e.target.value)}><option value="">À préciser…</option>{f.options?.map(option=><option key={option}>{option}</option>)}</select>:
    f.kind==='note'?<textarea value={value} rows={2} maxLength={900} onChange={e=>change(f.key,e.target.value)}/>:
    <input value={value} type={f.kind==='number'?'number':f.kind==='time'?'time':f.kind==='link'?'url':f.kind==='tel'?'tel':'text'} min={f.kind==='number'?f.min??0:undefined} max={f.kind==='number'?f.max??99999:undefined} step={f.kind==='number'?1:undefined}
     maxLength={f.kind==='link'?2048:f.key==='address'?900:230} placeholder={f.kind==='link'?'Automatique si l’adresse est renseignée':undefined} onChange={e=>change(f.key,e.target.value)}/>}
  </label>;
 })}</div>;
}
function ReadingFields({specs,values}:{specs:FieldSpec[];values:VenueValues}){
 const fields=specs.filter(f=>f.kind!=='link'&&values[f.key]&&venueFieldVisible(f,values));
 return fields.length?<dl className="pc-venue-details">{fields.map(f=><div key={f.key}><dt>{f.label}</dt><dd>{values[f.key].replaceAll('\n',f.kind==='check'?', ':'\n')}</dd></div>)}</dl>:null;
}
function MapLinks({venue}:{venue:ReceptionVenue}){
 const links=venueMapLinks(venue);
 return (links.maps||links.waze)?<div className="pc-actions">{links.maps&&<a href={links.maps} target="_blank" rel="noopener noreferrer">Ouvrir dans Google Maps</a>}{links.waze&&<a href={links.waze} target="_blank" rel="noopener noreferrer">Ouvrir dans Waze</a>}</div>:null;
}
function CodePanel({venue,dossierId,initial,editable=false,onSaved}:{venue:ReceptionVenue;dossierId?:string;initial?:EventCode|null;editable?:boolean;onSaved?:(code:EventCode)=>void}){
 const [show,setShow]=useState(false),[current,setCurrent]=useState(initial??null),[specific,setSpecific]=useState(initial?.code!=null),[value,setValue]=useState(initial?.code??''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[fault,setFault]=useState('');
 const code=effectiveVenueCode(venue.accessCode,current?.code??null);
 return <section className="pc-venue-section">
  <h4>Code d’accès</h4>
  <div className="pc-actions"><span>{current?.code!=null?'Propre à ce mariage':venue.accessCode?'Code fixe du lieu':'Aucun code renseigné'}</span>
   {code&&<button type="button" aria-expanded={show} onClick={()=>setShow(x=>!x)}>{show?'Masquer':'Afficher'} le code</button>}{show&&code&&<output>{code}</output>}
  </div>
  {editable&&dossierId&&<form onSubmit={async e=>{
   e.preventDefault();if(busy)return;
   setBusy(true);setFault('');setNotice('');
   try{
    const response=await request(path({dossier:dossierId,lieu:venue.id}),{method:'PUT',headers:{...json,'If-Match':current?.version??'absent'},body:JSON.stringify({code:specific?value:null})});
    if(!response.eventCode)throw Error('Enregistrement non confirmé.');
    setCurrent(response.eventCode);onSaved?.(response.eventCode);setValue(response.eventCode.code??'');setShow(false);setNotice('Accès enregistré pour ce mariage.');
   }catch(err){setFault(message(err))}finally{setBusy(false)}
  }} autoComplete="off">
   <fieldset className="pc-venue-form" disabled={busy}>
    <div className="pc-grid">
     <label className="pc-field">Accès pour ce mariage<select value={specific?'event':'fixed'} onChange={e=>setSpecific(e.target.value==='event')}>
      <option value="fixed">Utiliser le code fixe du lieu</option><option value="event">Définir un code propre à ce mariage</option>
     </select></label>
     {specific&&<label className="pc-field">Code propre à ce mariage<input type="password" autoComplete="new-password" value={value} onChange={e=>setValue(e.target.value)} required maxLength={160}/></label>}
    </div>
    <button type="submit" disabled={(specific?value.trim():null)===(current?.code??null)||(specific&&!value.trim())}>Enregistrer l’accès</button>
   </fieldset>
   {fault&&<p role="alert">{fault}</p>}{notice&&<p role="status">{notice}</p>}
  </form>}
 </section>;
}
function Details({venue,access}:{venue:ReceptionVenue;access?:ReactNode}){
 const values={...venue.info,address:venue.address};
 const legacy=venueFields.filter(([id])=>!['accessCode','address','manager'].includes(id)&&venue[id]);
 return <section aria-label="Fiche du lieu">
  {venueOverviewSections.map(({id,title,fields})=><section key={id} className="pc-venue-section">
   <h4>{title}</h4>
   <ReadingFields specs={fields} values={values}/>
   {id==='identity'&&<>
    {venue.manager&&<dl className="pc-venue-details"><div><dt>Ancienne saisie · propriétaire ou gestionnaire</dt><dd>{venue.manager}</dd></div></dl>}
    <MapLinks venue={venue}/>
    <Gallery id={venue.id} group={generalPhotoGroup} title="Photos générales" editable={false}/>
   </>}
  </section>)}
  {access}
  <section className="pc-venue-section"><h4>Zones du lieu</h4>
   {venue.zones.length===0&&<p>Aucune zone renseignée.</p>}
   {venue.zones.map(z=><details key={z.id} className="pc-venue-zone"><summary>{z.name}{z.info?.position?' · '+z.info.position:''}</summary>
    <ReadingFields specs={zoneFields} values={z.info??{}}/>
    <Gallery id={venue.id} group={z.id} title="Galerie de la zone" editable={false}/>
   </details>)}
  </section>
  {venueOperationsSections.map(({id,title,fields})=><section key={id} className="pc-venue-section">
   <h4>{title}</h4><ReadingFields specs={fields} values={values}/>
  </section>)}
  {!!legacy.length&&<section className="pc-venue-section"><h4>Informations complémentaires</h4>
   <dl className="pc-venue-details">{legacy.map(([id,label])=><div key={id}><dt>{label}</dt><dd>{venue[id]}</dd></div>)}</dl>
  </section>}
 </section>;
}
function VenueEditor({initial,onSave,onBusy,onDirty}:{initial:ReceptionVenue;onSave:(saved:ReceptionVenue)=>void;onBusy?:(busy:boolean)=>void;onDirty?:(dirty:boolean)=>void}){
 const [saved,setSaved]=useState(initial);
 const [draft,setDraft]=useState(()=>({...initial,zones:initial.id?withStandardVenueZones(initial.zones):initial.zones}));
 const [fault,setFault]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const dirty=JSON.stringify(saved)!==JSON.stringify(draft);
 useEffect(()=>{onDirty?.(dirty)},[onDirty,dirty]);
 const edit=(patch:Partial<ReceptionVenue>)=>setDraft(d=>({...d,...patch}));
 const zoneEdit=(id:string,fn:(z:VenueZone)=>VenueZone)=>setDraft(d=>({...d,zones:d.zones.map(z=>z.id===id?fn(z):z)}));
 const legacy=venueFields.filter(([id])=>!['address','accessCode','manager'].includes(id));
 async function save(e:FormEvent){
  e.preventDefault();if(busy)return;
  const {id,...fields}=draft;
  setBusy(true);onBusy?.(true);setFault('');setNotice('');
  try{
   const response=await request('',{method:'POST',headers:json,body:JSON.stringify({...fields,...(id?{id}:{})})});
   if(!response.venue)throw Error('Enregistrement non confirmé.');
   setSaved(response.venue);setDraft(response.venue);onSave(response.venue);
   setNotice('Fiche du lieu enregistrée.');
  }catch(err){setFault(message(err))}
  finally{setBusy(false);onBusy?.(false)}
 }
 return <form className="pc-venue-editor" onSubmit={save} autoComplete="off">
  <fieldset className="pc-venue-form" disabled={busy}>
   <label className="pc-field">Nom du lieu<input value={draft.name} onChange={e=>edit({name:e.target.value})} readOnly={!!draft.id} required maxLength={160}/></label>
   {venueOverviewSections.map(({id,title,fields})=><section className="pc-venue-section" key={id}>
    <h4>{title}</h4>
    <EditableFields specs={fields} values={{...draft.info,address:draft.address}} change={(key,value)=>key==='address'?edit({address:value}):edit({info:{...draft.info,[key]:value}})}/>
    {id==='identity'&&<>
     {draft.manager&&<label className="pc-field">Ancienne saisie · propriétaire ou gestionnaire<textarea maxLength={900} rows={2} value={draft.manager} onChange={e=>edit({manager:e.target.value})}/></label>}
     <MapLinks venue={draft}/>
     {saved.id&&<Gallery id={saved.id} group={generalPhotoGroup} title="Photos générales" editable/>}
    </>}
   </section>)}
   <section className="pc-venue-section"><h4>Code d’accès</h4>
    <label className="pc-field">Code fixe du lieu<input type="password" autoComplete="new-password" maxLength={160} value={draft.accessCode} onChange={e=>edit({accessCode:e.target.value})}/></label>
   </section>
   <section className="pc-venue-section"><h4>Zones du lieu</h4>
    <p className="pc-note">Pour une zone absente, choisis « Non ». Les photos sont disponibles après le premier enregistrement de la zone.</p>
    {draft.zones.map((z,i)=><details key={z.id} className="pc-venue-zone" open={i>=8&&!z.name?true:undefined}>
     <summary>{z.name||'Nouvelle zone'}{z.info?.position?' · '+z.info.position:''}</summary>
     <label className="pc-field">Nom de la zone<input aria-required="true" readOnly={i<8} value={z.name} maxLength={90} onChange={e=>zoneEdit(z.id,x=>({...x,name:e.target.value}))}/></label>
     <EditableFields specs={zoneFields} values={z.info??{}} change={(key,value)=>zoneEdit(z.id,x=>({...x,info:{...x.info,[key]:value}}))}/>
     {saved.id&&saved.zones.some(x=>x.id===z.id)&&<Gallery id={saved.id} group={z.id} title="Galerie de la zone" editable/>}
     {i>=8&&<button type="button" onClick={()=>{if(!saved.zones.some(x=>x.id===z.id)||window.confirm('Retirer cette zone et ses photos lors de l’enregistrement ?'))edit({zones:draft.zones.filter(x=>x.id!==z.id)});}}>Retirer la zone</button>}
    </details>)}
    <button type="button" disabled={draft.zones.length>=23} onClick={()=>edit({zones:[...draft.zones,{id:crypto.randomUUID(),name:''}]})}>Ajouter une zone</button>
   </section>
   {venueOperationsSections.map(({id,title,fields})=><section className="pc-venue-section" key={id}>
    <h4>{title}</h4>
    <EditableFields specs={fields} values={draft.info??{}} change={(key,value)=>edit({info:{...draft.info,[key]:value}})}/>
   </section>)}
   <section className="pc-venue-section"><h4>Informations complémentaires</h4>
    <div className="pc-grid">
     {legacy.filter(([key])=>key==='technical'||key==='waste'||draft[key]).map(([key,label])=><label key={key} className="pc-field">{label}<textarea maxLength={900} rows={2} value={draft[key]} onChange={e=>edit({[key]:e.target.value})}/></label>)}
    </div>
   </section>
   <div className="pc-venue-save"><button type="submit" className="pc-primary" disabled={!!draft.id&&!dirty}>Enregistrer la fiche</button>
    {fault&&<span role="alert">{fault}</span>}{notice&&<span role="status">{notice}</span>}
   </div>
  </fieldset>
 </form>;
}
function VenuePicker({venues,selected,editable,onChange,onCreate,disabled}:{venues:Summary[];selected:string;editable:boolean;onChange:(id:string)=>void;onCreate:(name:string)=>void;disabled:boolean}){
 const id=useId();
 const [typed,setTyped]=useState<string|null>(null),[open,setOpen]=useState(false),[active,setActive]=useState(-1);
 const selectedName=venues.find(v=>v.id===selected)?.name??'';
 const query=venueNameKey(typed??'');
 const matches=venues.filter(v=>!query||venueNameKey(v.name).includes(query));
 const choices=editable?[...matches,{id:'new',name:'+ Ajouter un lieu'}]:matches;
 function pick(idx:number){
  const choice=choices[idx];if(!choice)return;
  setOpen(false);setTyped(null);setActive(-1);
  if(choice.id==='new')onCreate(typed?.trim()??'');
  else onChange(choice.id);
 }
 return <div className="pc-field pc-venue-pick" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setOpen(false);setTyped(null);setActive(-1);}}}>
  <label htmlFor={id}>Lieu de réception</label>
  <div className="pc-venue-combo">
   <input id={id} role="combobox" aria-controls={id+'-options'} aria-expanded={open} aria-autocomplete="list"
    aria-activedescendant={open&&choices[active]?id+'-'+active:undefined}
    autoComplete="off" type="text" value={typed??selectedName} placeholder="Tape ou choisis un lieu" maxLength={160} disabled={disabled}
    onFocus={e=>{setOpen(true);e.currentTarget.select();}} onClick={()=>setOpen(true)}
    onChange={e=>{setTyped(e.target.value);setOpen(true);setActive(-1);}}
    onKeyDown={e=>{
     if(e.key==='Escape'){if(open){e.preventDefault();e.stopPropagation();setOpen(false);setTyped(null);setActive(-1);}return;}
     if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();setOpen(true);
      const next=e.key==='ArrowDown'?(active+1)%choices.length:(active<=0?choices.length-1:active-1);
      if(choices.length){setActive(next);document.getElementById(id+'-'+next)?.scrollIntoView({block:'nearest'});}
     }
     if(e.key==='Enter'&&open){e.preventDefault();if(active>=0)pick(active);else if(matches.length===1)pick(0);}
    }}/>
   {open&&<ul id={id+'-options'} role="listbox" aria-label="Lieux de réception disponibles">
    {!choices.length&&<li role="presentation">Aucun lieu trouvé.</li>}
    {choices.map((choice,index)=><li key={choice.id} id={id+'-'+index} role="option" aria-selected={choice.id===selected} data-active={index===active}
     onMouseDown={e=>e.preventDefault()} onClick={()=>pick(index)}>{choice.name}</li>)}
   </ul>}
  </div>
 </div>;
}
export function DossierReceptionVenue({dossierId,place,selectable,autofill,onSelect}:{dossierId:string;place:string;selectable:boolean;autofill:boolean;onSelect:(place:string)=>Promise<boolean>}){
 const titleId=useId(),dialog=useRef<HTMLDialogElement>(null);
 const [venues,setVenues]=useState<Summary[]>([]),[detail,setDetail]=useState<Reply>({});
 const [selected,setSelected]=useState(''),[fault,setFault]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[canEdit,setCanEdit]=useState(false),[notice,setNotice]=useState('');
 const [panel,setPanel]=useState<'read'|'edit'|'new'|null>(null),[draft,setDraft]=useState<ReceptionVenue|null>(null),[editorBusy,setEditorBusy]=useState(false),[editorDirty,setEditorDirty]=useState(false);
 const venue=detail.venue, linked=detail.linkedVenueId;
 useEffect(()=>{
  const controller=new AbortController();
  setFault('');setLoading(true);
  void Promise.all([
   request(path({dossier:dossierId}),{signal:controller.signal}),
   selectable?request('',{signal:controller.signal}):Promise.resolve(null),
  ]).then(([data,index])=>{
   if(controller.signal.aborted)return;
   setDetail(data);setVenues(sort(index?.venues??[]));setCanEdit(!!index?.canEdit);setSelected(data.venue?.id??'');
  }).catch(err=>{if(!controller.signal.aborted)setFault(message(err))})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return ()=>controller.abort();
 },[dossierId,place,selectable]);
 useEffect(()=>{
  if(panel&&!dialog.current?.open)dialog.current?.showModal();
  else if(!panel&&dialog.current?.open)dialog.current.close();
 },[panel]);
 const close=()=>{
  if(editorBusy||(editorDirty&&!window.confirm('Fermer la fiche sans enregistrer ?')))return;
  setPanel(null);setDraft(null);setEditorDirty(false);
 };
 async function associate(choice:Summary){
  setBusy(true);setFault('');setNotice('');
  try{
   const params={dossier:dossierId,lieu:choice.id,...(linked?{lien:linked}:{})};
   const result=await request(path(params),{method:'PATCH'});
   const previousPlaceChanged=autofill&&venueNameKey(choice.name)!==venueNameKey(place);
   setDetail(result);setSelected(choice.id);
   if(previousPlaceChanged&&!await onSelect(choice.name)){
    setNotice('Fiche associée, mais le nom du lieu n’a pas pu être mis à jour dans le Roadbook.');
   }else setNotice(autofill?'Lieu associé au dossier.':'Fiche associée. Le lieu du planning reste inchangé.');
   const latest=await request(path({dossier:dossierId}));
   setDetail(latest);
  }catch(err){setFault(message(err))}finally{setBusy(false)}
 }
 const choice=venues.find(v=>v.id===selected);
 return <div className="pc-reception-venue">
  {loading&&<p role="status">Recherche du lieu…</p>}
  {fault&&<p role="alert">{fault}</p>}{notice&&<p role="status">{notice}</p>}
  {!loading&&<div className="pc-venue-select">
   {selectable&&<VenuePicker venues={venues} selected={selected} editable={canEdit} disabled={busy}
    onChange={setSelected} onCreate={name=>{setDraft(newVenue(name||(!venue?place:'')));setPanel('new');}}/>}
   <div className="pc-actions">
    {selectable&&<button type="button" disabled={!choice||busy||(choice.id===linked&&(!autofill||venueNameKey(choice.name)===venueNameKey(place)))} onClick={()=>{if(choice)void associate(choice);}}>Utiliser ce lieu</button>}
    {venue&&<>{!selectable&&<strong>{venue.name}</strong>}<button type="button" onClick={()=>setPanel('read')}>En savoir + sur le lieu</button></>}
   </div>
  </div>}
  {place&&(!venue||venueNameKey(place)!==venueNameKey(venue.name))&&<p className="pc-note">Lieu actuel du planning : {place}{venue?' · Fiche associée : '+venue.name:''}.</p>}
  {!place&&!venue&&!loading&&!fault&&<p className="pc-note">Aucun lieu de réception renseigné.</p>}
  <p className="pc-note"><a href="/traiteur/lieux">Répertoire interne des lieux</a></p>
  <dialog ref={dialog} className="pc-venue-dialog" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();close();}}>
   {panel&&<>
    <header className="pc-venue-dialog-header"><h3 id={titleId}>{panel==='new'?'Ajouter un lieu':venue?.name}</h3>
     <button type="button" autoFocus disabled={editorBusy} onClick={close}>Fermer</button></header>
    <p className="pc-note">Fiche interne. Les codes et les photos ne sont pas inclus dans l’espace des mariés ni dans ses exports.</p>
    {panel==='read'&&venue&&<>
     {canEdit&&<button type="button" onClick={()=>{setDraft(venue);setPanel('edit')}}>Modifier la fiche du lieu</button>}
     <Details key={venue.id} venue={venue} access={detail.canEditCode&&<CodePanel key={venue.id} venue={venue} dossierId={dossierId} initial={detail.eventCode} onSaved={eventCode=>setDetail(x=>({...x,eventCode}))} editable/>}/>
    </>}
    {panel!=='read'&&draft&&<VenueEditor initial={draft} onDirty={setEditorDirty} onBusy={setEditorBusy} onSave={saved=>{
     setVenues(items=>withVenue(items,saved));setSelected(saved.id);setEditorDirty(false);
     if(panel==='new'){setPanel(null);setDraft(null);void associate(saved);}
     else{setDetail(x=>({...x,venue:saved}));setPanel('read');setDraft(null);}
    }}/>}
   </>}
  </dialog>
 </div>;
}

export default function ReceptionVenues({home=false}:{home?:boolean}={}){
 const [items,setItems]=useState<Summary[]|null>(null),[selected,setSelected]=useState(''),[canEdit,setCanEdit]=useState(false);
 const [venue,setVenue]=useState<ReceptionVenue|null>(null),[editor,setEditor]=useState(false);
 const [fault,setFault]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[loading,setLoading]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  void request('',{signal:controller.signal}).then(response=>{
   if(!controller.signal.aborted){setItems(sort(response.venues??[]));setCanEdit(!!response.canEdit);}
  }).catch(err=>{if(!controller.signal.aborted)setFault(message(err))});
  return ()=>controller.abort();
 },[]);
 useEffect(()=>{
  if(!dirty)return;
  const beforeUnload=(e:BeforeUnloadEvent)=>e.preventDefault();
  window.addEventListener('beforeunload',beforeUnload);
  return ()=>window.removeEventListener('beforeunload',beforeUnload);
 },[dirty]);
 const read=useRef<AbortController|null>(null);
 useEffect(()=>()=>read.current?.abort(),[]);
 function select(id:string){
  if(dirty&&!window.confirm('Quitter la fiche sans enregistrer ?'))return;
  read.current?.abort();setDirty(false);setSelected(id);setVenue(null);setEditor(false);setFault('');setLoading(!!id);
  if(!id)return;
  const controller=new AbortController();read.current=controller;
  void request(path({id}),{signal:controller.signal}).then(response=>{
   if(controller.signal.aborted)return;
   if(!response.venue)throw Error('Lieu introuvable.');
   setVenue(response.venue);setCanEdit(!!response.canEdit);
  }).catch(err=>{if(!controller.signal.aborted)setFault(message(err))})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
 }
 return <main className="pc pc-staff">
  <div className="pc-banner"><div className="pc-brand"><img src="/traiteur-marque/le-cercle.png" alt="Le Cercle-Project" width="56" height="56"/><span aria-hidden="true">LE CERCLE-PROJECT</span></div>
   <nav aria-label="Espaces du Cercle">{home?<><a href="/leader-home">Retour Leader Home</a><a href="/leader-home/lieux" aria-current="page">Lieux de réception</a></>:<><a href="/traiteur">Espace expérience culinaire</a><a href="/traiteur/lieux" aria-current="page">Lieux de réception</a><a href="/">Espace Équipe</a></>}</nav>
  </div>
  <div className="pc-container">
   <div className="pc-hero"><p>LE CERCLE-PROJECT · TRAITEUR</p><h1>Lieux de réception</h1><p>Le répertoire privé des lieux, des zones et de leurs contraintes techniques.</p></div>
   {fault&&<p role="alert">{fault}</p>}{(loading||items===null&&!fault)&&<p role="status">Ouverture du répertoire…</p>}
   {items&&<section className="pc-card"><h2>Choisir une fiche</h2>
    <VenuePicker venues={items} selected={selected} editable={canEdit} disabled={busy} onChange={select} onCreate={name=>{
     if(dirty&&!window.confirm('Quitter la fiche sans enregistrer ?'))return;
     read.current?.abort();setLoading(false);setDirty(false);setSelected('');setFault('');setVenue(newVenue(name));setEditor(true);
    }}/>
    {!items.length&&<p>Aucune fiche créée.</p>}
   </section>}
   {venue&&<section className="pc-card"><h2>{venue.name||'Nouveau lieu'}</h2>
    {editor&&canEdit?<VenueEditor key={venue.id||'new'} initial={venue} onBusy={setBusy} onDirty={setDirty} onSave={saved=>{
     setVenue(saved);setSelected(saved.id);setItems(list=>withVenue(list??[],saved));setDirty(false);
    }}/>:<>
     {canEdit&&<button type="button" onClick={()=>setEditor(true)}>Modifier la fiche du lieu</button>}
     <Details venue={venue} access={<CodePanel key={venue.id} venue={venue}/>}/>
    </>}
   </section>}
  </div>
 </main>;
}
