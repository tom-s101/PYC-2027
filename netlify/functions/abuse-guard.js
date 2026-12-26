/**
 * Small per-IP rate limiter for the public submit endpoints.
 * It lives in the function's memory, so it slows down a burst from one
 * address on a warm instance; it is not a hard global limit.
 */
const buckets = new Map();

function clientIp(event) {
  const h = event.headers || {};
  return h['x-nf-client-connection-ip'] || (h['x-forwarded-for'] || '').split(',')[0].trim() || h['client-ip'] || 'unknown';
}

/** Returns true when this IP has gone over `max` calls within `windowMs`. */
function isRateLimited(event, name, max, windowMs) {
  const key = name + '|' + clientIp(event);
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.start > windowMs) {
    buckets.set(key, { start: now, count: 1 });
    if (buckets.size > 5000) buckets.clear(); // keep memory bounded
    return false;
  }
  b.count += 1;
  return b.count > max;
}

module.exports = { isRateLimited, clientIp };

// Netlify gives every file here an address. This one only helps the others, so it answers "not found".
module.exports.handler = async () => ({ statusCode: 404, body: 'Not found' });
