'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {fr} from 'react-day-picker/locale';
import {Calendar} from '../ui/calendar';
import {bookDateError,bookDateHelp,bookDateMinYear,bookDateMaxYear,parseBookDate} from '../../lib/book-date';

export default function BookCreateDate(){
 const id=useId(),input=useRef<HTMLInputElement>(null);
 const [value,setValue]=useState(''),[invalid,setInvalid]=useState(false),[choosing,setChoosing]=useState(false);
 const iso=parseBookDate(value);
 const selected=iso?new Date(iso+'T12:00:00'):undefined;
 function change(next:string){
  setValue(next);
  const error=!!next&&!parseBookDate(next);
  input.current?.setCustomValidity(error?bookDateError:'');
  if(!error)setInvalid(false);
 }
 useEffect(()=>{
  const form=input.current?.form;
  const reset=()=>{
   if(input.current)input.current.setCustomValidity('');
   setValue('');setInvalid(false);setChoosing(false);
  };
  form?.addEventListener('reset',reset);
  return ()=>form?.removeEventListener('reset',reset);
 },[]);
 return <div className="pc-field">
  <label htmlFor={id}>Date</label>
  <input id={id} ref={input} type="text" required autoComplete="off" placeholder="JJ/MM/AAAA"
   value={value} aria-invalid={invalid||undefined} aria-describedby={id+'-help'+(invalid?' '+id+'-error':'')}
   onChange={event=>change(event.currentTarget.value)}
   onBlur={()=>{if(value&&!iso)setInvalid(true);}}
   onInvalid={()=>setInvalid(true)}/>
  <input type="hidden" name="date" value={iso}/>
  <small id={id+'-help'}>{bookDateHelp}</small>
  {invalid&&<small id={id+'-error'} role="alert">{bookDateError}</small>}
  <div>
   <button type="button" aria-expanded={choosing} aria-controls={id+'-calendar'} onClick={()=>setChoosing(!choosing)}>Choisir dans le calendrier</button>
   <div id={id+'-calendar'} hidden={!choosing} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();setChoosing(false);input.current?.focus();}}}>
    {choosing&&<Calendar mode="single" required locale={fr} showOutsideDays={false} selected={selected} defaultMonth={selected}
     startMonth={new Date(bookDateMinYear,0,1)} endMonth={new Date(bookDateMaxYear,11,1)}
     captionLayout="dropdown" autoFocus
     onSelect={date=>{
      if(!date)return;
      change(String(date.getDate()).padStart(2,'0')+'/'+String(date.getMonth()+1).padStart(2,'0')+'/'+date.getFullYear());
      setChoosing(false);input.current?.focus();
     }}/>}
   </div>
  </div>
 </div>;
}
