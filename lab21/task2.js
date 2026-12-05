import { Writable } from 'node:stream';
import { once } from 'node:events';
import { finished } from 'node:stream/promises';
const sink = new Writable({
  highWaterMark: 16,
  write(chunk, encoding, done) {
    setTimeout(() => {
      console.log('[WRITE]', chunk.toString());
      done();
    }, 25);
  }
});
sink.on('drain', () => console.log('drain: bufer svoboden'));
sink.on('error', (e) => console.error('Oshibka zapisi:', e.message));
sink.on('finish', () => console.log('finish: vse dannye zapisany'));
console.log('Zapusk Writable | highWaterMark:', sink.writableHighWaterMark);
for (let i = 1; i <= 6; i++) {
  const ready = sink.write('Chank ' + i + '; ');
  console.log('write(' + i + ') ->', ready);
  if (!ready) await once(sink, 'drain');
}
sink.end();
await finished(sink);
