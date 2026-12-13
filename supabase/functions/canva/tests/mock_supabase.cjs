const http = require('http'); const log = [];
http.createServer((q, r) => { let b=''; q.on('data', d => b += d); q.on('end', () => {
  const u = new URL(q.url, 'http://x'); log.push(q.method + ' ' + u.pathname + u.search.slice(0,80));
  const send = (c, o) => { r.writeHead(c, {'content-type':'application/json'}); r.end(JSON.stringify(o)); };
  if (u.pathname === '/__log') return send(200, log);
  if (u.pathname === '/auth/v1/user') { const t=(q.headers.authorization||'').replace('Bearer ',''); return t==='good'||t==='admin' ? send(200,{id: t==='admin'?'admin-1':'user-1', aud:'authenticated'}) : send(401,{msg:'bad'}); }
  if (u.pathname === '/rest/v1/admin_profiles') return send(200, u.search.includes('admin-1') ? {id:'admin-1'} : null);
  if (u.pathname.startsWith('/rest/v1/canva_oauth_states')) return q.method==='DELETE' ? (r.writeHead(204), r.end()) : (r.writeHead(201), r.end());
  if (u.pathname.startsWith('/rest/v1/canva_connections') && q.method==='HEAD') { r.writeHead(200, {'content-range':'*/3'}); return r.end(); }
  if (u.pathname.startsWith('/rest/v1/')) return send(200, null);
  send(404, {});
}); }).listen(54399);
