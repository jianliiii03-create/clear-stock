import { put, list, del } from '@vercel/blob';
import { authUser } from '../lib/auth.js';
const KEYS = ['item', 'code', 'dcode', 'kg', 'pkt', 'cat'];
const cleanInfo = info => { const c = {}; for (const k of KEYS) if (info && info[k]) c[k] = String(info[k]).slice(0, 100); return c; };
const metaOf = async id => {
  const { blobs } = await list({ prefix: `meta/${id}.` });
  return blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
};
const readJson = b => fetch(b.url, { cache: 'no-store' }).then(r => r.json());
export default async function handler(req, res) {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  try {
    if (req.method === 'GET') {
      const blobs = []; let cursor;
      do { const r = await list({ prefix: 'meta/', cursor }); blobs.push(...r.blobs); cursor = r.cursor; } while (cursor);
      const items = (await Promise.all(blobs.map(b => readJson(b).catch(() => null)))).filter(Boolean);
      const m = new Map();
      for (const r of items) { const o = m.get(r.id); if (!o || (r.edited || r.time) >= (o.edited || o.time)) m.set(r.id, r); }
      return res.json([...m.values()].sort((a, b) => b.time - a.time));
    }
    if (req.method === 'POST') {
      if (Array.isArray(req.body?.discard)) {
        const urls = req.body.discard.filter(u => { try { const x = new URL(u); return x.hostname.endsWith('.public.blob.vercel-storage.com') && x.pathname.startsWith('/media/'); } catch { return false; } });
        if (urls.length) await del(urls);
        return res.json({ ok: true });
      }
      const { files, note, info } = req.body || {};
      if (!Array.isArray(files) || !files.length) return res.status(400).json({ error: 'No files' });
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const rec = { id, user, time: Date.now(), note: String(note || '').slice(0, 500), info: cleanInfo(info),
        files: files.map(f => ({ url: f.url, name: f.name, type: String(f.type).startsWith('video') ? 'video' : 'image' })) };
      await put(`meta/${id}.json`, JSON.stringify(rec), { access: 'public', contentType: 'application/json', addRandomSuffix: false });
      return res.json(rec);
    }
    if (req.method === 'PUT') {
      const { id } = req.query;
      const blobs = await metaOf(id);
      if (!blobs[0]) return res.status(404).json({ error: 'Not found' });
      const rec = await readJson(blobs[0]);
      if (rec.user !== user && user !== 'admin') return res.status(403).json({ error: 'Not allowed' });
      rec.note = String((req.body || {}).note || '').slice(0, 500);
      rec.info = cleanInfo((req.body || {}).info);
      rec.edited = Date.now();
      await put(`meta/${id}.v${rec.edited}.json`, JSON.stringify(rec), { access: 'public', contentType: 'application/json', addRandomSuffix: false });
      await del(blobs.map(b => b.url));
      return res.json(rec);
    }
    if (req.method === 'DELETE') {
      const { id } = req.query;
      const blobs = await metaOf(id);
      if (!blobs[0]) return res.status(404).json({ error: 'Not found' });
      const rec = await readJson(blobs[0]);
      if (rec.user !== user && user !== 'admin') return res.status(403).json({ error: 'Not allowed' });
      await del([...blobs.map(b => b.url), ...rec.files.map(f => f.url)]);
      return res.json({ ok: true });
    }
    res.status(405).end();
  } catch (e) { res.status(500).json({ error: e.message }); }
}
