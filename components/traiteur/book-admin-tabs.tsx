'use client';
export default function BookAdminTabs({active='gestion'}:{active?:'gestion'|'performance'|'documents'}){
 return <nav className="pc-tabs book-admin-tabs" aria-label="Administration Traiteur">
  {([['gestion','/geoffroy','Dossiers et gestion'],['performance','/geoffroy/performance','Performance'],['documents','/geoffroy/documents','Documents à partager']] as const).map(([v,url,label])=><a key={v} href={url} aria-current={active===v?'page':undefined}>{label}</a>)}
 </nav>
}
