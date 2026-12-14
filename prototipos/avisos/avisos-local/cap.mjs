import { XMLParser, XMLValidator } from 'fast-xml-parser';
const parser = new XMLParser({removeNSPrefix:true, parseTagValue:false, processEntities:false});
const array = x => x == null ? [] : Array.isArray(x) ? x : [x];
const clean = (x,n=300) => typeof x === 'string' ? x.trim().slice(0,n) : '';
function time(x) {
  return typeof x==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(x) ? Date.parse(x) : NaN;
}
export function readCAP(raw,{allowTest=false}={}) {
  if (typeof raw !== 'string' || Buffer.byteLength(raw)>130_000 || /<!\s*(?:DOCTYPE|ENTITY)/i.test(raw) || XMLValidator.validate(raw)!==true) return null;
  const a=parser.parse(raw)?.alert;
  if(!a || !(a.status==='Actual' || (allowTest && a.status==='Test')) || a.scope!=='Public' || !['Alert','Update','Cancel'].includes(a.msgType)) return null;
  const sender=clean(a.sender,180), identifier=clean(a.identifier,180), sent=time(a.sent);
  if(!sender||!identifier||!Number.isFinite(sent)) return null;
  const refs=clean(a.references,3000).split(/\s+/).flatMap(r=>{
    const parts=r.split(',');
    return parts.length===3 && parts[0]===sender && parts[1] && Number.isFinite(time(parts[2])) ? [parts[0]+'|'+parts[1]] : [];
  });
  const key=sender+'|'+identifier;
  if(a.msgType==='Cancel') return refs.length ? {key,sent,refs,type:'Cancel'} : null;
  if(a.msgType==='Update' && !refs.length) return null;
  const infos=array(a.info).filter(x=>x && array(x.category).includes('Met'));
  const i=infos.find(x=>/^es(?:-|$)/i.test(clean(x.language))) || infos.find(x=>!x.language);
  if(!i)return null;
  const expires=time(i.expires), starts=time(i.effective ?? a.sent);
  if(!Number.isFinite(expires)||!Number.isFinite(starts)||expires<=Math.max(sent,starts))return null;
  const event=clean(i.event,100), area=array(i.area).map(x=>clean(x?.areaDesc,180)).filter(Boolean).join(' · ').slice(0,400);
  if(!event||!area)return null;
  return {key,sent,refs,type:a.msgType, starts, expires,event, area, headline:clean(i.headline,140)||event, summary:clean(i.description,1200), instruction:clean(i.instruction,800), severity:clean(i.severity,30), demo:a.status==='Test'};
}
export function activeCAP(records,now=Date.now()) {
  const all=new Map(), superseded=new Set();
  for(const a of records.filter(Boolean).sort((a,b)=>a.sent-b.sent)){
    if(a.sent>now || (a.starts??a.sent)>now || all.has(a.key))continue;
    all.set(a.key,a);
    for(const key of a.refs) if(key!==a.key) superseded.add(key);
  }
  return [...all.values()].filter(a=>a.type!=='Cancel' && !superseded.has(a.key) && a.expires>now).sort((a,b)=>b.sent-a.sent);
}
