import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import {
  assertMatchChatAccess,
  markMatchMessagesRead,
  sendMessageToMatch
} from '../services/chat.service.js';
import { verifyToken } from '../utils/authHelpers.js';
import { setIO } from './ioRegistry.js';

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

function createSocketEventLimiter(maxEvents, windowMs) {
  const timestamps = [];
  return () => {
    const now = Date.now();
    while (timestamps.length > 0 && now - timestamps[0] > windowMs) {
      timestamps.shift();
    }
    if (timestamps.length >= maxEvents) {
      return false;
    }
    timestamps.push(now);
    return true;
  };
}

export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true
    }
  });

  setIO(io);

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || '');
      const token =
        socket.handshake.auth?.token ||
        cookies.teamup_token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7).trim()
          : null);

      if (!token) {
        return next(new Error('UNAUTHORIZED'));
      }

      const payload = verifyToken(token);
      const user = await User.findById(payload.sub).select('_id name role isBanned tokenVersion').lean();
      if (!user || user.isBanned || (payload.tv ?? 0) !== (user.tokenVersion || 0)) {
        return next(new Error('UNAUTHORIZED'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('TOKEN_INVALID'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    const allowMessage = createSocketEventLimiter(20, 10000);
    const allowTyping = createSocketEventLimiter(30, 10000);

    socket.join(`user:${userId}`);

    socket.on('chat:join', async ({ matchId } = {}, ack) => {
      try {
        await assertMatchChatAccess(matchId, userId);
        socket.join(`match:${String(matchId)}`);
        if (typeof ack === 'function') ack({ ok: true });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('chat:leave', ({ matchId } = {}) => {
      if (matchId) {
        socket.leave(`match:${String(matchId)}`);
      }
    });

    socket.on('chat:message', async ({ matchId, content, clientId } = {}, ack) => {
      if (!allowMessage()) {
        if (typeof ack === 'function') {
          ack({ ok: false, code: 'RATE_LIMIT_MESSAGE', error: 'Sending messages too quickly. Please slow down.' });
        }
        return;
      }
      try {
        const { message, deduplicated } = await sendMessageToMatch({
          matchId,
          senderId: userId,
          content,
          clientId
        });
        if (typeof ack === 'function') {
          ack({ ok: true, message, deduplicated });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, code: err.code || 'ERROR', error: err.message });
        }
      }
    });

    socket.on('chat:typing', async ({ matchId, isTyping } = {}) => {
      if (!allowTyping() || !matchId) return;
      try {
        await assertMatchChatAccess(matchId, userId);
        socket.to(`match:${String(matchId)}`).emit('chat:typing', {
          matchId,
          userId,
          name: socket.user.name,
          isTyping: Boolean(isTyping)
        });
      } catch {
        // Silently ignore unauthorized typing events
      }
    });

    socket.on('chat:read', async ({ matchId } = {}, ack) => {
      try {
        const result = await markMatchMessagesRead({ matchId, userId });
        if (typeof ack === 'function') ack({ ok: true, ...result });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });
  });

  return io;
}
