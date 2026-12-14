const xml = value => String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
export function ejemplo({id='demo-01',sent=Date.now()-60_000,expires=Date.now()+3*3_600_000,area='Asunción y Central',event='Tormentas fuertes',severity='Severe',type='Alert',status='Test',refs=''}={}) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
  <identifier>${xml(id)}</identifier><sender>demo.mapa.local</sender>
  <sent>${new Date(sent).toISOString()}</sent><status>${xml(status)}</status><msgType>${xml(type)}</msgType><scope>Public</scope>
  ${refs?'<references>'+xml(refs)+'</references>':''}
  <info><language>es-PY</language><category>Met</category><event>${xml(event)}</event>
  <urgency>Expected</urgency><severity>${xml(severity)}</severity><certainty>Likely</certainty>
  <expires>${new Date(expires).toISOString()}</expires><headline>${xml(event)}</headline>
  <description>Ejemplo ficticio para comprobar el mapa y las notificaciones. No describe el estado del tiempo.</description>
  <area><areaDesc>${xml(area)}</areaDesc></area></info>
</alert>`;
}
