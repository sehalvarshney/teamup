let ioInstance = null;

export function setIO(io) {
  ioInstance = io;
}

export function getIO() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitToMatch(matchId, event, payload) {
  if (!ioInstance || !matchId) return;
  ioInstance.to(`match:${String(matchId)}`).emit(event, payload);
}
