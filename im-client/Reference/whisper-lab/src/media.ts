declare global {
  interface Window { __WHISPER_ASSETS__?: Record<string,string> }
}
export function asset(path?:string){
  if(!path)return path;
  return window.__WHISPER_ASSETS__?.[path]??path;
}
