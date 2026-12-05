export class Cache {
  entries = new Map();
  revision = 0;
  hits = 0;
  misses = 0;
  get(key) {
    const entry = this.entries.get(key);
    if (entry && entry.until > Date.now()) {
      this.hits++;
      return entry.value;
    }
    this.misses++;
  }
  put(key, value, revision) {
    if (revision !== this.revision) return;
    if (this.entries.size >= 128)
      this.entries.delete(this.entries.keys().next().value);
    this.entries.set(key, { value, until: Date.now() + 60000 });
  }
  clear() {
    this.revision++;
    this.entries.clear();
  }
  stats() {
    return {
      hits: this.hits,
      misses: this.misses,
      entries: this.entries.size,
      ttl: 60
    };
  }
}
