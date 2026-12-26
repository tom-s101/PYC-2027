/**
 * Reads an uploaded screenshot (base64, with or without a data: prefix) and checks what it
 * really is by its first bytes. Returns { buffer, ext, mime } or { status, error }.
 */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function readImage(value) {
  const b64 = typeof value === 'string' ? value.replace(/^data:[^;]+;base64,/, '') : '';
  if (!b64) return { status: 400, error: 'Please attach your payment screenshot.' };
  if (b64.length > MAX_IMAGE_BYTES * 1.4) return { status: 413, error: 'Image is too large. Please choose a smaller screenshot.' };
  const b = Buffer.from(b64, 'base64');
  if (b.length > MAX_IMAGE_BYTES) return { status: 413, error: 'Image is too large. Please choose a smaller screenshot.' };
  if (b.length > 3 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return { buffer: b, ext: 'jpg', mime: 'image/jpeg' };
  if (b.length > 8 && b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG') return { buffer: b, ext: 'png', mime: 'image/png' };
  if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { buffer: b, ext: 'webp', mime: 'image/webp' };
  return { status: 400, error: 'Please upload a JPG, PNG or WebP screenshot.' };
}

module.exports = { readImage };

// Netlify gives every file here an address. This one only helps the others, so it answers "not found".
module.exports.handler = async () => ({ statusCode: 404, body: 'Not found' });
