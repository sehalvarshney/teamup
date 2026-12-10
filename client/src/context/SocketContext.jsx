import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createSocketConnection, disconnectSocket } from '../services/socket.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user, refreshUser, logout } = useAuth();
  const toast = useToast();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!user) {
      disconnectSocket();
      setSocket(null);
      setConnected(false);
      return;
    }

    const s = createSocketConnection();
    setSocket(s);

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onNotify = (payload) => {
      setNotifications((prev) => [{ ...payload, id: Date.now(), read: false }, ...prev.slice(0, 19)]);
      if (payload?.type === 'MODERATION_WARNING') {
        toast.error(`${payload.title}${payload.body ? `: ${payload.body}` : ''}`);
        refreshUser();
      } else if (payload?.title) {
        toast.info(`${payload.title}${payload.body ? `: ${payload.body}` : ''}`);
      }
    };
    const onAccountBanned = (payload) => {
      toast.error(payload?.reason || 'Your account has been suspended by an administrator.');
      logout();
    };

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('notify', onNotify);
    s.on('account:banned', onAccountBanned);

    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('notify', onNotify);
      s.off('account:banned', onAccountBanned);
      s.disconnect();
      setConnected(false);
    };
  }, [user?._id, refreshUser, logout, toast]);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  return (
    <SocketContext.Provider value={{ socket, connected, notifications, clearNotifications }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
}
