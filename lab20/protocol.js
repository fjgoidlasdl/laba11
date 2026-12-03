export function problem(status, message) {
  return Object.assign(new Error(message), {status});
}
export function send(res, status, type, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  res.end(body);
}
export function json(res, value, status=200) {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(value,null,2));
}
export function html(res, title, lines, status=200) {
  const escape = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  send(res,status,'text/html; charset=utf-8',['<!doctype html>','<html lang="ru-Latn"><meta charset="utf-8">',
    '<title>'+escape(title)+'</title>','<h1>'+escape(title)+'</h1>',...lines.map(s=>'<p>'+escape(s)+'</p>'),'</html>'].join('\n'));
}
export function readBody(req) {
  return new Promise((resolve,reject)=>{
    let size=0;
    const chunks=[];
    req.on('error',()=>reject(problem(400,'Oshibka chteniya tela')));
    req.on('data',chunk=>{
      size+=chunk.length;
      if(size<=1024*1024) chunks.push(chunk);
      else {
        chunks.length=0;
        reject(problem(413,'Telo prevyshaet 1 MiB'));
      }
    });
    req.on('end',()=>{
      console.log('Razmer tela:',size,'bait |',req.method,req.url);
      if(size<=1024*1024) resolve(Buffer.concat(chunks));
    });
  });
}
export function parseJson(buffer) {
  try { return JSON.parse(buffer.toString('utf8')); }
  catch { throw problem(400,'Nekorrektnyi JSON'); }
}
export function mediaType(req) {
  return (req.headers['content-type']||'application/octet-stream').split(';')[0].trim().toLowerCase();
}
