import {activeServiceValues,cocktailSelection,doubledCocktailSelection,serviceFieldVisible} from './event-menu.ts';
import {cocktailFor, culinary, pieceLinks} from './portal-fields.ts';

const fields = ['bites', 'optionalAmuse', 'starter', 'optionalStarter', 'main', 'sides', 'optionalMain', 'optionalSides', 'cheese', 'dessert', 'soft', 'wine', 'station', 'brunch', 'customDetails'] as const;
export type Piece = {id: string; label: string; field: typeof fields[number]; section: string; doubled?:boolean};
type ProductionLine = {pieceId?: string; label: string; recipe?: string; catalogVersion?: number};

export function pieceLabelKey(label: string) {
 return label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function soldPieces(values: Record<string, string>,tasting=false,fallbackFormula?:string): Piece[] {
 const active=activeServiceValues(values,tasting,fallbackFormula);
 const doubled=new Set(doubledCocktailSelection(values));
 return fields.flatMap(field => {
  if(!serviceFieldVisible(field,values,tasting,fallbackFormula))return [];
  const section = culinary.find(f => f.id === field)!.label;
  const seen = new Set<string>();
  return (field==='bites'?cocktailSelection(values):((field==='optionalMain'||field==='optionalSides'?active[field]:values[field])||'').split(/\r?\n/)).flatMap(line => {
   const label = line.trim();
   const key = pieceLabelKey(label);
   if (!label || seen.has(key)) return [];
   seen.add(key);
   return [{id: field + ':' + (key || label), label, field, section, ...(field==='bites'&&doubled.has(label)?{doubled:true}:{})}];
  });
 });
}

const known = new Map(Object.entries(pieceLinks).map(([label, recipe]) => [pieceLabelKey(label), recipe]));

export function suggestedFiche(piece: Piece, links: Record<string,string> = {}) {
 const key = pieceLabelKey(piece.label);
 return Object.hasOwn(links, key) ? links[key] : known.get(key);
}

export function withPieceIds<T extends ProductionLine>(pieces: Piece[], lines: T[]): T[] {
 return lines.map(line => {
  if (line.pieceId) return line;
  const labelKey = pieceLabelKey(line.label);
  const matches = pieces.filter(piece => pieceLabelKey(piece.label) === labelKey);
  return matches.length === 1 ? {...line, pieceId: matches[0].id} : line;
 });
}

export function piecesWithoutFiche(pieces: Piece[], lines: ProductionLine[]) {
 const covered = new Set(withPieceIds(pieces, lines).filter(line => line.recipe && line.catalogVersion).map(line => line.pieceId));
 return pieces.filter(piece => !covered.has(piece.id));
}

export function catalogueCocktailLabels() {
 return [...new Set(['Fusion','Eden'].flatMap(formula => {
  const menu=cocktailFor(formula);
  return menu.mode==='catalog'?menu.groups.flatMap(group=>group.items):[];
 }))];
}
