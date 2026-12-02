import { getSafeLocalStorage } from '../local-storage.ts';
// Presentation preferences may fail without preventing native chat or task review.
export function readDesktopPreference(key:string):string|null {try{return getSafeLocalStorage()?.getItem(key) ?? null;}catch{return null;}}
export function writeDesktopPreference(key:string,value:string):void {try{getSafeLocalStorage()?.setItem(key,value);}catch{/* Browser layout remains usable for this visit. */}}
