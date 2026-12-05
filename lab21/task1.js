import { Readable } from 'node:stream';
const lines = [
  'Gruppa: 477',
  'Student: Timoshenko Egor Ivanovich',
  'Laboratornaya: 21, variant 23',
  'Tema: Potoki v Node.js'
];
let index = 0;
const source = new Readable({
  read() {
    this.push(index < lines.length ? lines[index++] : null);
  }
});
console.log('Zapusk Readable');
source.on('data', (chunk) =>
  console.log('Chank:', chunk.toString(), '| bait:', chunk.length)
);
source.on('end', () => console.log('end: prochitano chankov', index));
source.on('error', (e) => {
  console.error('Oshibka:', e.message);
  process.exitCode = 1;
});
