const { Redis } = require('@upstash/redis');

const kv = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN
});

const MAX_HISTORY = 300;
const PRESENCE_TTL_MS = 15000;   // a user is "online" if seen in last 15s
const TYPING_TTL_MS = 4000;      // a "typing" flag expires after 4s of no refresh
const DEFAULT_ROOMS = ['general', 'random'];

function roomKey(room) {
  return `room:${room}`;
}
function messagesKey(room) {
  return `${roomKey(room)}:messages`;
}
function presenceKey(room) {
  return `${roomKey(room)}:presence`;
}
function typingKey(room) {
  return `${roomKey(room)}:typing`;
}

async function ensureDefaultRooms() {
  const existing = await kv.smembers('rooms:list');
  if (!existing || existing.length === 0) {
    await kv.sadd('rooms:list', ...DEFAULT_ROOMS);
  }
}

function sanitizeRoomName(room) {
  if (!room || typeof room !== 'string') return null;
  const clean = room.trim().toLowerCase().replace(/[^a-z0-9\-_]/g, '').slice(0, 24);
  return clean || null;
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = {
  kv,
  MAX_HISTORY,
  PRESENCE_TTL_MS,
  TYPING_TTL_MS,
  DEFAULT_ROOMS,
  roomKey,
  messagesKey,
  presenceKey,
  typingKey,
  ensureDefaultRooms,
  sanitizeRoomName,
  cors
};
