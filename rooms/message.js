const { kv, messagesKey, sanitizeRoomName, cors } = require('../_lib');

async function mutateMessage(room, messageId, mutateFn) {
  const key = messagesKey(room);
  const raw = await kv.lrange(key, 0, -1);
  const messages = (raw || []).map((m) => (typeof m === 'string' ? JSON.parse(m) : m));

  const idx = messages.findIndex((m) => m.id === messageId);
  if (idx === -1) return null;

  const updated = mutateFn(messages[idx]);
  messages[idx] = updated;

  // Rewrite the whole list (lists in this app are capped at MAX_HISTORY, so this stays cheap)
  if (messages.length > 0) {
    await kv.del(key);
    await kv.rpush(key, ...messages.map((m) => JSON.stringify(m)));
  }

  return updated;
}

module.exports = async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  const room = sanitizeRoomName(req.query.room);
  const messageId = req.query.id;
  if (!room) return res.status(400).json({ error: 'Invalid room' });
  if (!messageId) return res.status(400).json({ error: 'Message id required' });

  try {
    if (req.method === 'PATCH') {
      const { action, username, text, emoji } = req.body;

      if (action === 'edit') {
        if (!text || !text.trim()) {
          return res.status(400).json({ error: 'Text required for edit' });
        }
        const updated = await mutateMessage(room, messageId, (m) => {
          if (m.username !== username) throw new Error('FORBIDDEN');
          return { ...m, text: text.trim().slice(0, 1000), edited: true };
        });
        if (!updated) return res.status(404).json({ error: 'Message not found' });
        return res.status(200).json({ message: updated });
      }

      if (action === 'react') {
        if (!emoji || typeof emoji !== 'string') {
          return res.status(400).json({ error: 'Emoji required' });
        }
        const updated = await mutateMessage(room, messageId, (m) => {
          const reactions = { ...(m.reactions || {}) };
          const list = new Set(reactions[emoji] || []);
          if (list.has(username)) {
            list.delete(username); // toggle off
          } else {
            list.add(username);
          }
          if (list.size === 0) {
            delete reactions[emoji];
          } else {
            reactions[emoji] = Array.from(list);
          }
          return { ...m, reactions };
        });
        if (!updated) return res.status(404).json({ error: 'Message not found' });
        return res.status(200).json({ message: updated });
      }

      return res.status(400).json({ error: 'Unknown action' });
    }

    if (req.method === 'DELETE') {
      const { username } = req.body;
      const updated = await mutateMessage(room, messageId, (m) => {
        if (m.username !== username) throw new Error('FORBIDDEN');
        return { ...m, text: '', deleted: true, fileUrl: null };
      });
      if (!updated) return res.status(404).json({ error: 'Message not found' });
      return res.status(200).json({ message: updated });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    if (err.message === 'FORBIDDEN') {
      return res.status(403).json({ error: 'You can only edit or delete your own messages' });
    }
    console.error('message mutate error', err);
    return res.status(500).json({ error: 'Server error' });
  }
};
