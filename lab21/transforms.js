import { Transform } from 'node:stream';
import { StringDecoder } from 'node:string_decoder';
export class UpperCaseTransform extends Transform {
  _transform(chunk, encoding, done) {
    done(null, '[477] ' + chunk.toString().toUpperCase());
  }
}
export class JsonParserTransform extends Transform {
  constructor() {
    super({ readableObjectMode: true });
    this.tail = '';
    this.decoder = new StringDecoder('utf8');
  }
  parse(text, flush) {
    const lines = (this.tail + text).split(/\r?\n/);
    this.tail = flush ? '' : lines.pop();
    for (const line of lines) if (line.trim()) this.push(JSON.parse(line));
  }
  _transform(chunk, encoding, done) {
    try {
      this.parse(this.decoder.write(chunk), false);
      done();
    } catch (e) {
      done(e);
    }
  }
  _flush(done) {
    try {
      this.parse(this.decoder.end(), true);
      done();
    } catch (e) {
      done(e);
    }
  }
}
export class FilterTransform extends Transform {
  constructor(test) {
    super({ objectMode: true, highWaterMark: 8 });
    this.test = test;
  }
  _transform(row, encoding, done) {
    done(null, this.test(row) ? row : undefined);
  }
}
