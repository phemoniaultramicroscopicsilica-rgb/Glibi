const {
  kv,
  MAX_HISTORY,
  messagesKey,
  sanitizeRoomName,
  cors
} = require('../_lib');

module.exports = async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  const room = sanitizeRoomName(req.query.room);
  if (!room) return res.status(400).json({ error: 'Invalid room' });

  try {
    if (req.method === 'GET') {
      const raw = await kv.lrange(messagesKey(room), 0, -1);
      const messages = (raw || []).map((m) => (typeof m === 'string' ? JSON.parse(m) : m));
      return res.status(200).json({ messages });
    }

    if (req.method === 'POST') {
      const { username, text, fileUrl, fileName, fileType } = req.body;

      if (!username || typeof username !== 'string' || !username.trim()) {
        return res.status(400).json({ error: 'Username is required' });
      }
      if ((!text || !text.trim()) && !fileUrl) {
        return res.status(400).json({ error: 'Message text or file is required' });
      }

      const message = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        username: username.trim().slice(0, 30),
        text: text ? text.trim().slice(0, 1000) : '',
        timestamp: Date.now(),
        edited: false,
        deleted: false,
        reactions: {},
        fileUrl: fileUrl || null,
        fileName: fileName ? String(fileName).slice(0, 200) : null,
        fileType: fileType ? String(fileType).slice(0, 100) : null
      };

      await kv.rpush(messagesKey(room), JSON.stringify(message));
      await kv.ltrim(messagesKey(room), -MAX_HISTORY, -1);

      return res.status(200).json({ success: true, message });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('messages error', err);
    return res.status(500).json({ error: 'Server error' });
  }
};
