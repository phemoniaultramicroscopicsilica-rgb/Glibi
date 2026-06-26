const {
  kv,
  presenceKey,
  typingKey,
  sanitizeRoomName,
  cors,
  PRESENCE_TTL_MS,
  TYPING_TTL_MS
} = require('../_lib');

module.exports = async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  const room = sanitizeRoomName(req.query.room || (req.body && req.body.room));
  if (!room) return res.status(400).json({ error: 'Invalid room' });

  try {
    if (req.method === 'POST') {
      // Heartbeat: { username, typing: true/false }
      const { username, typing } = req.body;
      if (!username || !username.trim()) {
        return res.status(400).json({ error: 'Username required' });
      }
      const clean = username.trim().slice(0, 30);
      const now = Date.now();

      await kv.hset(presenceKey(room), { [clean]: now });

      if (typing) {
        await kv.hset(typingKey(room), { [clean]: now });
      } else {
        await kv.hdel(typingKey(room), clean);
      }

      return res.status(200).json({ success: true });
    }

    if (req.method === 'GET') {
      const now = Date.now();

      const presenceRaw = await kv.hgetall(presenceKey(room));
      const typingRaw = await kv.hgetall(typingKey(room));

      const online = Object.entries(presenceRaw || {})
        .filter(([, ts]) => now - Number(ts) <= PRESENCE_TTL_MS)
        .map(([user]) => user);

      const typingUsers = Object.entries(typingRaw || {})
        .filter(([, ts]) => now - Number(ts) <= TYPING_TTL_MS)
        .map(([user]) => user);

      return res.status(200).json({ online, typing: typingUsers });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('presence error', err);
    return res.status(500).json({ error: 'Server error' });
  }
};
