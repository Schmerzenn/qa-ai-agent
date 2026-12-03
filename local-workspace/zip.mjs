// Minimal ZIP (store, UTF-8 filenames), no extra dependencies.
const table = Array.from({ length: 256 }, (_, i) => { let c = i; for (let j = 0; j < 8; j++)
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc(b) { let c = 0xffffffff; for (const x of b)
    c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export function zip(entries) { const parts = [], central = []; let off = 0, cs = 0; for (const [name, value] of entries) {
    const n = Buffer.from(name), b = Buffer.isBuffer(value) ? value : Buffer.from(value), l = Buffer.alloc(30), c = Buffer.alloc(46), sum = crc(b);
    l.writeUInt32LE(0x04034b50);
    l.writeUInt16LE(20, 4);
    l.writeUInt16LE(0x800, 6);
    l.writeUInt16LE(33, 12);
    l.writeUInt32LE(sum, 14);
    l.writeUInt32LE(b.length, 18);
    l.writeUInt32LE(b.length, 22);
    l.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x800, 8);
    c.writeUInt16LE(33, 14);
    c.writeUInt32LE(sum, 16);
    c.writeUInt32LE(b.length, 20);
    c.writeUInt32LE(b.length, 24);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(off, 42);
    parts.push(l, n, b);
    central.push(c, n);
    off += l.length + n.length + b.length;
    cs += c.length + n.length;
} const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cs, 12); end.writeUInt32LE(off, 16); return Buffer.concat([...parts, ...central, end]); }
