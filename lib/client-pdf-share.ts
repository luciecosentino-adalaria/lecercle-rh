export type PdfShareTarget = Pick<Navigator,'canShare'|'share'>;

export function canShareClientPdf(target: Partial<PdfShareTarget>, file: File): boolean {
  try {
    return typeof target.share==='function' && target.canShare?.({files:[file]})===true;
  } catch {
    return false;
  }
}

export function whatsappRecapLink() {
  const message='Bonjour, voici le récapitulatif de notre entretien avec Le Cercle Project.';
  return 'https://wa.me/?text='+encodeURIComponent(message);
}

export async function shareClientPdf(target: Partial<PdfShareTarget>, file: File) {
  if (!canShareClientPdf(target,file)) return 'unavailable';
  try {
    // Call before awaiting anything: the OS chooser requires a user gesture.
    await target.share!({files:[file]});
    return 'handed-off';
  } catch (e) {
    return (e as {name?:string})?.name==='AbortError'?'cancelled':'unavailable';
  }
}
