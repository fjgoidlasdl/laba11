import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { MongoClient } from 'mongodb';
import { WebSocketServer, WebSocket } from 'ws';
import { createApp } from './app.js';
if (existsSync('.env')) process.loadEnvFile();
export async function start(stage) {
  const client = new MongoClient(
    process.env.MONGO_URI || 'mongodb://127.0.0.1:27017',
    { serverSelectionTimeoutMS: 8000 }
  );
  await client.connect();
  const db = client.db(process.env.DB_NAME || 'bbmo_01_23');
  const ws = stage >= 5 ? new WebSocketServer({ noServer: true }) : null;
  const notify = (operation, id) => {
    for (const peer of ws?.clients || [])
      if (peer.readyState === WebSocket.OPEN)
        peer.send(JSON.stringify({ operation, id }));
  };
  const app = await createApp(db, stage, notify);
  const tls = process.env.TLS_CERT && process.env.TLS_KEY;
  if (process.env.NODE_ENV === 'production' && !tls)
    throw Error('Zadaite TLS_CERT i TLS_KEY');
  const server = tls
    ? https.createServer(
        {
          cert: readFileSync(process.env.TLS_CERT),
          key: readFileSync(process.env.TLS_KEY)
        },
        app.callback()
      )
    : http.createServer(app.callback());
  if (ws)
    server.on('upgrade', (req, socket, head) => {
      if (req.url !== '/ws') {
        socket.destroy();
        return;
      }
      ws.handleUpgrade(req, socket, head, (peer) =>
        ws.emit('connection', peer, req)
      );
    });
  server.listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || '127.0.0.1',
    () =>
      console.log(
        'Server Koa: zadanie',
        stage,
        'port',
        server.address().port,
        'baza',
        db.databaseName
      )
  );
  const stop = async () => {
    for (const peer of ws?.clients || []) peer.terminate();
    ws?.close();
    server.close();
    await client.close();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
