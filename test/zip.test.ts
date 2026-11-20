import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';
import { buildZip } from '../src/lib/server/zip.ts';

const LOCAL_SIGNATURE = 0x04034b50;
const EOCD_SIGNATURE = 0x06054b50;
const decoder = new TextDecoder();

interface ParsedEntry {
  name: string;
  crc: number;
  data: Uint8Array;
}

function parseLocalEntries(zip: Uint8Array): ParsedEntry[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const entries: ParsedEntry[] = [];
  let offset = 0;

  while (
    offset + 4 <= zip.byteLength &&
    view.getUint32(offset, true) === LOCAL_SIGNATURE
  ) {
    const method = view.getUint16(offset + 8, true);
    assert.equal(method, 0);
    const crc = view.getUint32(offset + 14, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const uncompressedSize = view.getUint32(offset + 22, true);
    assert.equal(compressedSize, uncompressedSize);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = decoder.decode(zip.subarray(nameStart, nameStart + nameLength));
    const data = zip.subarray(dataStart, dataStart + compressedSize);
    entries.push({ name, crc, data });
    offset = dataStart + compressedSize;
  }

  return entries;
}

describe('buildZip', () => {
  const input = [
    { name: 'b.txt', content: 'bee' },
    { name: 'a.md', content: '# A' },
  ];

  it('starts with a local header and ends with the EOCD record', () => {
    const zip = buildZip(input);
    assert.equal(new DataView(zip.buffer).getUint32(0, true), LOCAL_SIGNATURE);

    const eocd = new DataView(
      zip.buffer,
      zip.byteOffset + zip.byteLength - 22,
      22
    );
    assert.equal(eocd.getUint32(0, true), EOCD_SIGNATURE);
    assert.equal(eocd.getUint16(8, true), input.length);
    assert.equal(eocd.getUint16(10, true), input.length);
  });

  it('writes entries in the given order with matching CRCs', () => {
    const zip = buildZip(input);
    const entries = parseLocalEntries(zip);

    assert.deepEqual(
      entries.map((entry) => entry.name),
      ['b.txt', 'a.md']
    );
    for (const [index, entry] of entries.entries()) {
      const expected = new TextEncoder().encode(input[index].content);
      assert.deepEqual(Buffer.from(entry.data), Buffer.from(expected));
      assert.equal(entry.crc, crc32(expected) >>> 0);
    }
  });

  it('is byte-identical for identical input', () => {
    const first = buildZip(input);
    const second = buildZip(input);
    assert.deepEqual(Buffer.from(first), Buffer.from(second));
  });
});
