/**
 * Pure client-side selective JPEG EXIF APP1 builder.
 * Allows preserving only the specific metadata categories the user chose to keep
 * (GPS, Device, Timestamp) while stripping everything else.
 */

function asciiBytes(str) {
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    bytes.push(code < 128 ? code : 63);
  }
  bytes.push(0);
  return bytes;
}

function padEven(arr) {
  if (arr.length % 2 === 1) arr.push(0);
  return arr;
}

function decimalToDmsRationals(decimal) {
  const abs = Math.abs(decimal);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const secFloat = (minFloat - min) * 60;
  const secNum = Math.round(secFloat * 100);
  return [deg, 1, min, 1, secNum, 100];
}

function toExifTimestamp(ts) {
  // "2026-12-13 14:22:08" -> "2026:12:13 14:22:08"
  return String(ts).replace(/^(\d{4})-(\d{2})-(\d{2})/, '$1:$2:$3');
}

/**
 * Build an APP1 (0xFFE1) segment containing only the kept metadata categories.
 * Returns null if nothing needs to be written.
 */
export function buildSelectiveExifApp1(exif, keep) {
  const wantGps = Boolean(keep.gps && exif?.gps);
  const wantDevice = Boolean(keep.device && exif?.device);
  const wantTimestamp = Boolean(keep.timestamp && exif?.timestamp);

  if (!wantGps && !wantDevice && !wantTimestamp) {
    return null;
  }

  // Collect IFD entries (tag, type, count, rawBytesForLongDataOrInlineVal, isInline)
  const ifd0Entries = [];
  const exifEntries = [];
  const gpsEntries = [];

  if (wantDevice) {
    if (exif.device.make) {
      ifd0Entries.push({ tag: 0x010f, type: 2, bytes: asciiBytes(exif.device.make) });
    }
    if (exif.device.model) {
      ifd0Entries.push({ tag: 0x0110, type: 2, bytes: asciiBytes(exif.device.model) });
    }
    if (exif.device.lens) {
      exifEntries.push({ tag: 0xa434, type: 2, bytes: asciiBytes(exif.device.lens) });
    }
  }

  // Always write upright orientation = 1 when writing EXIF
  ifd0Entries.push({ tag: 0x0112, type: 3, count: 1, inlineVal: 1 });

  if (wantTimestamp) {
    const dtStr = toExifTimestamp(exif.timestamp);
    ifd0Entries.push({ tag: 0x0132, type: 2, bytes: asciiBytes(dtStr) });
    exifEntries.push({ tag: 0x9003, type: 2, bytes: asciiBytes(dtStr) });
  }

  if (wantGps) {
    const latRef = exif.gps.lat >= 0 ? 'N' : 'S';
    const lngRef = exif.gps.lng >= 0 ? 'E' : 'W';
    const latRationals = decimalToDmsRationals(exif.gps.lat);
    const lngRationals = decimalToDmsRationals(exif.gps.lng);

    const latBytes = [];
    for (const v of latRationals) {
      latBytes.push(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff);
    }
    const lngBytes = [];
    for (const v of lngRationals) {
      lngBytes.push(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff);
    }

    gpsEntries.push({ tag: 0x0001, type: 2, count: 2, inlineBytes: [latRef.charCodeAt(0), 0, 0, 0] });
    gpsEntries.push({ tag: 0x0002, type: 5, count: 3, bytes: latBytes });
    gpsEntries.push({ tag: 0x0003, type: 2, count: 2, inlineBytes: [lngRef.charCodeAt(0), 0, 0, 0] });
    gpsEntries.push({ tag: 0x0004, type: 5, count: 3, bytes: lngBytes });
  }

  // Reserve pointer entries if needed
  const hasExifIfd = exifEntries.length > 0;
  const hasGpsIfd = gpsEntries.length > 0;
  if (hasExifIfd) ifd0Entries.push({ tag: 0x8769, type: 4, count: 1, pointerTo: 'exif' });
  if (hasGpsIfd) ifd0Entries.push({ tag: 0x8825, type: 4, count: 1, pointerTo: 'gps' });

  ifd0Entries.sort((a, b) => a.tag - b.tag);
  exifEntries.sort((a, b) => a.tag - b.tag);
  gpsEntries.sort((a, b) => a.tag - b.tag);

  const ifd0Offset = 8;
  const ifd0Size = 2 + ifd0Entries.length * 12 + 4;
  const exifIfdOffset = ifd0Offset + ifd0Size;
  const exifIfdSize = hasExifIfd ? 2 + exifEntries.length * 12 + 4 : 0;
  const gpsIfdOffset = exifIfdOffset + exifIfdSize;
  const gpsIfdSize = hasGpsIfd ? 2 + gpsEntries.length * 12 + 4 : 0;

  let dataOffset = gpsIfdOffset + gpsIfdSize;
  const dataBuf = [];

  const allocateData = (raw) => {
    const off = dataOffset;
    const padded = padEven([...raw]);
    dataBuf.push(...padded);
    dataOffset += padded.length;
    return off;
  };

  const serializeIfd = (entries) => {
    const buf = [];
    const n = entries.length;
    buf.push(n & 0xff, (n >> 8) & 0xff);

    for (const e of entries) {
      buf.push(e.tag & 0xff, (e.tag >> 8) & 0xff);
      buf.push(e.type & 0xff, (e.type >> 8) & 0xff);

      const count = e.count ?? e.bytes.length;
      buf.push(count & 0xff, (count >> 8) & 0xff, (count >> 16) & 0xff, (count >> 24) & 0xff);

      if (e.inlineBytes) {
        buf.push(...e.inlineBytes);
      } else if (e.inlineVal !== undefined) {
        const v = e.inlineVal;
        buf.push(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff);
      } else if (e.pointerTo === 'exif') {
        const v = exifIfdOffset;
        buf.push(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff);
      } else if (e.pointerTo === 'gps') {
        const v = gpsIfdOffset;
        buf.push(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff);
      } else if (e.bytes.length <= 4) {
        const padded4 = [...e.bytes];
        while (padded4.length < 4) padded4.push(0);
        buf.push(...padded4);
      } else {
        const off = allocateData(e.bytes);
        buf.push(off & 0xff, (off >> 8) & 0xff, (off >> 16) & 0xff, (off >> 24) & 0xff);
      }
    }

    buf.push(0, 0, 0, 0); // next IFD = 0
    return buf;
  };

  const tiff = [
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    ...serializeIfd(ifd0Entries),
    ...(hasExifIfd ? serializeIfd(exifEntries) : []),
    ...(hasGpsIfd ? serializeIfd(gpsEntries) : []),
    ...dataBuf,
  ];

  const payload = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff];
  const segLen = payload.length + 2;
  return new Uint8Array([0xff, 0xe1, (segLen >> 8) & 0xff, segLen & 0xff, ...payload]);
}

/**
 * Inject an APP1 EXIF segment into a freshly encoded JPEG Blob.
 * @param {Blob} jpegBlob
 * @param {Uint8Array | null} app1Bytes
 * @returns {Promise<Blob>}
 */
export async function injectApp1IntoJpegBlob(jpegBlob, app1Bytes) {
  if (!app1Bytes) return jpegBlob;
  const buf = new Uint8Array(await jpegBlob.arrayBuffer());
  if (buf.length < 2 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    return jpegBlob;
  }
  const out = new Uint8Array(buf.length + app1Bytes.length);
  out.set(buf.slice(0, 2), 0);
  out.set(app1Bytes, 2);
  out.set(buf.slice(2), 2 + app1Bytes.length);
  return new Blob([out], { type: 'image/jpeg' });
}
