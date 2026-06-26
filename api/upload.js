const { put } = require('@vercel/blob');
const { cors } = require('./_lib');

const MAX_SIZE_BYTES = 8 * 1024 * 1024; // 8MB cap

module.exports = async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const filename = req.headers['x-filename'] || 'upload';
    const contentType = req.headers['content-type'] || 'application/octet-stream';

    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_SIZE_BYTES) {
        return res.status(413).json({ error: 'File too large (max 8MB)' });
      }
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    if (buffer.length === 0) {
      return res.status(400).json({ error: 'Empty file' });
    }

    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${decodeURIComponent(filename).replace(/[^a-zA-Z0-9.\-_]/g, '_')}`;

    const blob = await put(safeName, buffer, {
      access: 'public',
      contentType
    });

    return res.status(200).json({
      url: blob.url,
      fileName: decodeURIComponent(filename),
      fileType: contentType
    });
  } catch (err) {
    console.error('upload error', err);
    return res.status(500).json({ error: 'Upload failed' });
  }
};

module.exports.config = {
  api: {
    bodyParser: false
  }
};
