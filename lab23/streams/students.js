import { WebSocket } from 'ws';
export async function publishChanges(stream, ws, invalidate) {
  console.log('Change Stream zapushchen');
  try {
    for await (const event of stream) {
      invalidate();
      const msg = {
        operation: event.operationType,
        id: event.documentKey?._id
      };
      console.log('[Change Stream]', JSON.stringify(msg));
      for (const peer of ws.clients)
        if (peer.readyState === WebSocket.OPEN) peer.send(JSON.stringify(msg));
    }
  } finally {
    await stream.close();
  }
}
