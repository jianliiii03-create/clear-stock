import crypto from 'crypto';
const S = () => process.env.AUTH_SECRET || 'change-me';
export function sign(u) {
  const p = `${u}|${Date.now() + 7 * 864e5}`;
  return Buffer.from(p).toString('base64url') + '.' + crypto.createHmac('sha256', S()).update(p).digest('hex');
}
export function verify(t) {
  try {
    const [b, h] = (t || '').split('.');
    const p = Buffer.from(b, 'base64url').toString();
    const x = crypto.createHmac('sha256', S()).update(p).digest('hex');
    if (h.length !== x.length || !crypto.timingSafeEqual(Buffer.from(h), Buffer.from(x))) return null;
    const [u, e] = p.split('|');
    return +e > Date.now() ? u : null;
  } catch { return null; }
}
export const authUser = req => verify((req.headers.authorization || '').replace('Bearer ', ''));
