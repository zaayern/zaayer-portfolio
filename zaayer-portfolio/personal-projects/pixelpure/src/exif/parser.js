/**
 * Pure client-side binary EXIF / TIFF parser for JPEG images.
 * Zero network requests, zero external dependencies.
 */

const TAG_NAMES = {
  0x010f: 'Make',
  0x0110: 'Model',
  0x0112: 'Orientation',
  0x011a: 'XResolution',
  0x011b: 'YResolution',
  0x0128: 'ResolutionUnit',
  0x0131: 'Software',
  0x0132: 'DateTime',
  0x013b: 'Artist',
  0x829a: 'ExposureTime',
  0x829d: 'FNumber',
  0x8769: 'ExifIFDPointer',
  0x8825: 'GPSInfoIFDPointer',
  0x8827: 'ISOSpeedRatings',
  0x9000: 'ExifVersion',
  0x9003: 'DateTimeOriginal',
  0x9004: 'DateTimeDigitized',
  0x920a: 'FocalLength',
  0xa002: 'PixelXDimension',
  0xa003: 'PixelYDimension',
  0xa430: 'CameraOwnerName',
  0xa431: 'BodySerialNumber',
  0xa432: 'LensSpecification',
  0xa433: 'LensMake',
  0xa434: 'LensModel',
};

const GPS_TAG_NAMES = {
  0x0000: 'GPSVersionID',
  0x0001: 'GPSLatitudeRef',
  0x0002: 'GPSLatitude',
  0x0003: 'GPSLongitudeRef',
  0x0004: 'GPSLongitude',
  0x0005: 'GPSAltitudeRef',
  0x0006: 'GPSAltitude',
  0x0007: 'GPSTimeStamp',
  0x001d: 'GPSDateStamp',
};

const TYPE_SIZES = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  7: 1, // UNDEFINED
  9: 4, // SLONG
  10: 8, // SRATIONAL
};

function readAscii(view, start, length) {
  let out = '';
  const end = Math.min(start + length, view.byteLength);
  for (let i = start; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function readTagValue(view, tiffStart, entryOffset, type, count, littleEndian) {
  const unitSize = TYPE_SIZES[type];
  if (!unitSize) return null;

  const totalBytes = unitSize * count;
  const valueOffset = totalBytes <= 4
    ? entryOffset + 8
    : tiffStart + view.getUint32(entryOffset + 8, littleEndian);

  if (valueOffset < tiffStart || valueOffset + totalBytes > view.byteLength) {
    return null;
  }

  if (type === 2) {
    return readAscii(view, valueOffset, count);
  }

  const values = [];
  for (let i = 0; i < count; i++) {
    const off = valueOffset + i * unitSize;
    switch (type) {
      case 1:
      case 7:
        values.push(view.getUint8(off));
        break;
      case 3:
        values.push(view.getUint16(off, littleEndian));
        break;
      case 4:
        values.push(view.getUint32(off, littleEndian));
        break;
      case 9:
        values.push(view.getInt32(off, littleEndian));
        break;
      case 5: {
        const num = view.getUint32(off, littleEndian);
        const den = view.getUint32(off + 4, littleEndian);
        values.push(den ? num / den : 0);
        break;
      }
      case 10: {
        const num = view.getInt32(off, littleEndian);
        const den = view.getInt32(off + 4, littleEndian);
        values.push(den ? num / den : 0);
        break;
      }
      default:
        return null;
    }
  }

  return count === 1 ? values[0] : values;
}

function readIfd(view, tiffStart, ifdOffset, littleEndian, ifdName, tagMap, rawTags) {
  const absOffset = tiffStart + ifdOffset;
  if (absOffset + 2 > view.byteLength) return {};

  const numEntries = view.getUint16(absOffset, littleEndian);
  const parsed = {};

  for (let i = 0; i < numEntries; i++) {
    const entryOffset = absOffset + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;

    const tag = view.getUint16(entryOffset, littleEndian);
    const type = view.getUint16(entryOffset + 2, littleEndian);
    const count = view.getUint32(entryOffset + 4, littleEndian);
    const value = readTagValue(view, tiffStart, entryOffset, type, count, littleEndian);

    if (value !== null && value !== '') {
      parsed[tag] = value;
      const name = tagMap[tag] || `Tag_0x${tag.toString(16).padStart(4, '0').toUpperCase()}`;
      const displayVal = Array.isArray(value)
        ? value.map((v) => (typeof v === 'number' ? Number(v.toFixed(4)) : v)).join(', ')
        : String(value);

      rawTags.push({
        ifd: ifdName,
        tagHex: `0x${tag.toString(16).padStart(4, '0').toUpperCase()}`,
        name,
        value: displayVal,
      });
    }
  }

  return parsed;
}

function dmsToDecimal(dms, ref) {
  if (!Array.isArray(dms) || dms.length < 3) return null;
  const deg = Number(dms[0]) || 0;
  const min = Number(dms[1]) || 0;
  const sec = Number(dms[2]) || 0;
  const abs = deg + min / 60 + sec / 3600;
  const sign = ref === 'S' || ref === 'W' ? -1 : 1;
  return Number((abs * sign).toFixed(6));
}

function formatExifTimestamp(raw) {
  if (!raw || typeof raw !== 'string') return null;
  // Convert "YYYY:MM:DD HH:MM:SS" -> "YYYY-MM-DD HH:MM:SS"
  const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}:\d{2}:\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}` : raw;
}

/**
 * Parse EXIF metadata from an ArrayBuffer of an image file.
 * @param {ArrayBuffer} buffer
 * @returns {{
 *   hasExif: boolean,
 *   orientation: number,
 *   gps: { lat: number, lng: number, latRef: string, lngRef: string, formatted: string } | null,
 *   device: { make: string, model: string, lens: string, formatted: string } | null,
 *   timestamp: string | null,
 *   rawTags: Array<{ ifd: string, tagHex: string, name: string, value: string }>
 * }}
 */
export function parseExifFromBuffer(buffer) {
  const empty = {
    hasExif: false,
    orientation: 1,
    gps: null,
    device: null,
    timestamp: null,
    rawTags: [],
  };

  if (!buffer || buffer.byteLength < 12) return empty;

  const view = new DataView(buffer);
  // Only JPEG SOI (0xFFD8) carries APP1 EXIF in standard camera files
  if (view.getUint16(0, false) !== 0xffd8) {
    return empty;
  }

  let offset = 2;
  let tiffStart = -1;

  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    if ((marker & 0xff00) !== 0xff00) break;
    if (marker === 0xffda || marker === 0xffd9) break; // SOS / EOI

    const segLength = view.getUint16(offset + 2, false);
    if (segLength < 2 || offset + 2 + segLength > view.byteLength) break;

    if (marker === 0xffe1) {
      // Check "Exif\0\0"
      if (
        offset + 10 <= view.byteLength &&
        view.getUint32(offset + 4, false) === 0x45786966 &&
        view.getUint16(offset + 8, false) === 0x0000
      ) {
        tiffStart = offset + 10;
        break;
      }
    }

    offset += 2 + segLength;
  }

  if (tiffStart < 0 || tiffStart + 8 > view.byteLength) {
    return empty;
  }

  const byteOrder = view.getUint16(tiffStart, false);
  const littleEndian = byteOrder === 0x4949; // 'II'
  if (!littleEndian && byteOrder !== 0x4d4d) {
    return empty;
  }

  if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) {
    return empty;
  }

  const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
  const rawTags = [];

  const ifd0 = readIfd(view, tiffStart, firstIfdOffset, littleEndian, 'IFD0', TAG_NAMES, rawTags);
  const exifIfd = ifd0[0x8769]
    ? readIfd(view, tiffStart, ifd0[0x8769], littleEndian, 'ExifIFD', TAG_NAMES, rawTags)
    : {};
  const gpsIfd = ifd0[0x8825]
    ? readIfd(view, tiffStart, ifd0[0x8825], littleEndian, 'GPS', GPS_TAG_NAMES, rawTags)
    : {};

  const orientation = Number(ifd0[0x0112]) || 1;
  const make = typeof ifd0[0x010f] === 'string' ? ifd0[0x010f] : '';
  const model = typeof ifd0[0x0110] === 'string' ? ifd0[0x0110] : '';
  const lens = typeof exifIfd[0xa434] === 'string' ? exifIfd[0xa434] : '';

  let device = null;
  if (make || model || lens) {
    const camName = [make, model].filter(Boolean).join(' ');
    const formatted = [camName, lens ? `Lens: ${lens}` : ''].filter(Boolean).join(' · ');
    device = { make, model, lens, formatted };
  }

  const timestamp = formatExifTimestamp(
    exifIfd[0x9003] || exifIfd[0x9004] || ifd0[0x0132] || null
  );

  let gps = null;
  if (gpsIfd[0x0002] && gpsIfd[0x0004]) {
    const latRef = String(gpsIfd[0x0001] || 'N').toUpperCase();
    const lngRef = String(gpsIfd[0x0003] || 'W').toUpperCase();
    const lat = dmsToDecimal(gpsIfd[0x0002], latRef);
    const lng = dmsToDecimal(gpsIfd[0x0004], lngRef);
    if (lat !== null && lng !== null) {
      const formatted = `${Math.abs(lat).toFixed(4)}° ${latRef}, ${Math.abs(lng).toFixed(4)}° ${lngRef}`;
      gps = { lat, lng, latRef, lngRef, formatted };
    }
  }

  return {
    hasExif: rawTags.length > 0,
    orientation,
    gps,
    device,
    timestamp,
    rawTags,
  };
}

/**
 * Inspect an image filename for potentially revealing dates or descriptive words.
 * @param {string} filename
 * @returns {{ hasClues: boolean, reason: string }}
 */
export function analyzeFilename(filename) {
  const base = filename.replace(/\.[^.]+$/, '');
  const hasDate = /\d{4}[-_]?\d{2}[-_]?\d{2}|\d{8}/.test(base);
  const hasWords = /[a-zA-Z]{3,}/.test(base.replace(/^(img|dsc|pxl|photo|image)[-_]?/i, ''));

  if (hasDate && hasWords) {
    return { hasClues: true, reason: 'Contains capture date and descriptive words' };
  }
  if (hasDate) {
    return { hasClues: true, reason: 'Contains embedded date pattern' };
  }
  if (hasWords) {
    return { hasClues: true, reason: 'Contains descriptive words' };
  }
  return { hasClues: false, reason: 'No obvious identifying clues' };
}
