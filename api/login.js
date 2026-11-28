import { sign } from '../lib/auth.js';
export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { username, password } = req.body || {};
  const users = (process.env.USERS || 'admin:admin123').split(',').map(s => s.trim().split(':'));
  if (!users.some(([u, p]) => u === username && p === password))
    return res.status(401).json({ error: 'Wrong username or password' });
  res.json({ token: sign(username), username });
}
