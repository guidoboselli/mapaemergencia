import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Sirve exclusivamente en loopback. No escribe config.js ni se conecta a Supabase.
const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.argv[2] || 8080);
const mime = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png"};
const config = (await readFile(path.join(root,"config.js"),"utf8"))
  .replace(/(SUPABASE_URL\s*:\s*)"[^"]*"/, '$1""')
  .replace(/(SUPABASE_ANON_KEY\s*:\s*)"[^"]*"/, '$1""');
if (!/SUPABASE_URL\s*:\s*""/.test(config) || !/SUPABASE_ANON_KEY\s*:\s*""/.test(config)) throw Error("No se pudo verificar el modo prueba");
http.createServer(async (req,res)=>{
  const raw = String(req.url || "/").split("?")[0];
  const name=raw==="/"?"index.html":raw.slice(1);
  if (!["GET", "HEAD"].includes(req.method) || !/^(?:vendor\/)?[a-zA-Z0-9_.-]+\.(?:html|js|css|svg|png)$/.test(name)) {
    res.writeHead(404).end(); return;
  }
  try{
    const body=name==="config.js"?config:await readFile(path.join(root,name));
    res.writeHead(200,{"Content-Type":mime[path.extname(name)],"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
    res.end(req.method==="HEAD"?undefined:body);
  }catch{res.writeHead(404).end();}
}).listen(port,"127.0.0.1",()=>console.log("Demo local, sin Supabase: http://127.0.0.1:"+port+"/"));