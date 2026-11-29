import { put, list, del } from '@vercel/blob';
import { authUser } from '../lib/auth.js';
export default async function handler(req, res) {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  try {
    if (req.method === 'GET') {
      const blobs = []; let cursor;
      do { const r = await list({ prefix: 'meta/', cursor }); blobs.push(...r.blobs); cursor = r.cursor; } while (cursor);
      const items = (await Promise.all(blobs.map(b => fetch(b.url, { cache: 'no-store' }).then(r => r.json()).catch(() => null)))).filter(Boolean);
      return res.json(items.sort((a, b) => b.time - a.time));
    }
    if (req.method === 'POST') {
      if (Array.isArray(req.body?.discard)) {
        const urls = req.body.discard.filter(u => { try { const x = new URL(u); return x.hostname.endsWith('.public.blob.vercel-storage.com') && x.pathname.startsWith('/media/'); } catch { return false; } });
        if (urls.length) await del(urls);
        return res.json({ ok: true });
      }
      const { files, note, info } = req.body || {};
      const clean = {};
      for (const k of ['item', 'code', 'dcode', 'kg', 'pkt', 'cat']) if (info && info[k]) clean[k] = String(info[k]).slice(0, 100);
      if (!Array.isArray(files) || !files.length) return res.status(400).json({ error: 'No files' });
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const rec = { id, user, time: Date.now(), note: String(note || '').slice(0, 500), info: clean,
        files: files.map(f => ({ url: f.url, name: f.name, type: String(f.type).startsWith('video') ? 'video' : 'image' })) };
      await put(`meta/${id}.json`, JSON.stringify(rec), { access: 'public', contentType: 'application/json', addRandomSuffix: false });
      return res.json(rec);
    }
    if (req.method === 'DELETE') {
      const { id } = req.query;
      const { blobs } = await list({ prefix: `meta/${id}.json` });
      if (!blobs[0]) return res.status(404).json({ error: 'Not found' });
      const rec = await fetch(blobs[0].url, { cache: 'no-store' }).then(r => r.json());
      if (rec.user !== user && user !== 'admin') return res.status(403).json({ error: 'Not allowed' });
      await del([blobs[0].url, ...rec.files.map(f => f.url)]);
      return res.json({ ok: true });
    }
    res.status(405).end();
  } catch (e) { res.status(500).json({ error: e.message }); }
}
