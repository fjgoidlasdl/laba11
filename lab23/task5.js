import Koa from 'koa';
import { WebSocketServer, WebSocket } from 'ws';
import { client, db, initialize, metrics } from './config/db.js';
import { StudentDAO } from './dao/student.js';
import { studentRoutes } from './routes/students.js';
import { middleware } from './middleware/http.js';
process.env.LOG_DB = '1';
const collection = await initialize(),
  app = new Koa();
middleware(app, db, metrics);
const { router, invalidate } = studentRoutes(
  new StudentDAO(collection),
  null,
  metrics
);
app.use(router.routes()).use(router.allowedMethods());
const stream = collection.watch([], { maxAwaitTimeMS: 200 });
await stream.tryNext();
const server = app.listen(Number(process.env.PORT || 3000), '127.0.0.1', () =>
  console.log(
    'Koa i WebSocket: port',
    server.address().port,
    'baza',
    db.databaseName
  )
);
const ws = new WebSocketServer({ server, path: '/ws' });
async function stop() {
  await stream.close();
  for (const peer of ws.clients) peer.terminate();
  ws.close();
  server.close();
  await client.close();
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
console.log('Change Stream zapushchen');
try {
  for await (const event of stream) {
    invalidate();
    const msg = { operation: event.operationType, id: event.documentKey?._id };
    console.log('[Change Stream]', JSON.stringify(msg));
    for (const peer of ws.clients)
      if (peer.readyState === WebSocket.OPEN) peer.send(JSON.stringify(msg));
  }
} finally {
  await stream.close();
}
