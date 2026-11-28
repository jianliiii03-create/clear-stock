import { verify } from '../lib/auth.js';
export default async function handler(req, res) {
  try {
    const { handleUpload } = await import('@vercel/blob/client');
    const json = await handleUpload({
      body: req.body, request: req,
      onBeforeGenerateToken: async (pathname, payload) => {
        if (!verify(payload)) throw new Error('Unauthorized');
        return { allowedContentTypes: ['image/*', 'video/*'], maximumSizeInBytes: 300 * 1024 * 1024, addRandomSuffix: true };
      },
      onUploadCompleted: async () => {}
    });
    res.json(json);
  } catch (e) {
    console.error('UPLOAD ERROR', e);
    res.status(400).json({ error: String(e.message || e) });
  }
}
