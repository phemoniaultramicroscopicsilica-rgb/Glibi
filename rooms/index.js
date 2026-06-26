const { kv, ensureDefaultRooms, sanitizeRoomName, cors } = require('./_lib');

module.exports = async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    await ensureDefaultRooms();

    if (req.method === 'GET') {
      const rooms = await kv.smembers('rooms:list');
      return res.status(200).json({ rooms: (rooms || []).sort() });
    }

    if (req.method === 'POST') {
      const { room } = req.body;
      const clean = sanitizeRoomName(room);
      if (!clean) {
        return res.status(400).json({ error: 'Invalid room name (use letters, numbers, - or _)' });
      }
      await kv.sadd('rooms:list', clean);
      return res.status(200).json({ room: clean });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('rooms error', err);
    return res.status(500).json({ error: 'Server error' });
  }
};
