import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Send,
  MessageSquare,
  CheckCheck,
  Check,
  ShieldAlert,
  Github,
  Linkedin,
  ArrowLeft
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { ReportBlockModal } from '../components/ReportBlockModal.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatTime, getErrorMessage, safeExternalUrl } from '../utils/formatters.js';

export function ChatPage() {
  const { matchId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [matches, setMatches] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [input, setInput] = useState('');
  const [typingUser, setTypingUser] = useState(null);
  const [safetyOpen, setSafetyOpen] = useState(false);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const loadMatches = async () => {
    setLoadingMatches(true);
    try {
      const { data } = await api.get('/matches');
      const list = data.data.matches || [];
      setMatches(list);
      if (!matchId && list.length > 0) {
        navigate(`/chat/${list[0]._id}`, { replace: true });
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingMatches(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const activeMatch = matches.find((m) => m._id === matchId);

  // Load history + mark read when matchId changes
  useEffect(() => {
    if (!matchId) return;
    setLoadingChat(true);
    setTypingUser(null);

    api
      .get(`/matches/${matchId}/messages`)
      .then((res) => {
        setMessages(res.data.data.messages || []);
        return api.post(`/matches/${matchId}/read`);
      })
      .then(() => {
        setMatches((prev) =>
          prev.map((m) => (m._id === matchId ? { ...m, unreadCount: 0 } : m))
        );
      })
      .catch((err) => {
        toast.error(getErrorMessage(err));
        setMessages([]);
      })
      .finally(() => setLoadingChat(false));
  }, [matchId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typingUser]);

  // Socket room subscription & real-time events
  useEffect(() => {
    if (!socket || !matchId) return;

    socket.emit('chat:join', { matchId });
    socket.emit('chat:read', { matchId });

    const onMessage = (msg) => {
      if (String(msg.matchId) !== String(matchId)) {
        // Update unread count for other threads
        setMatches((prev) =>
          prev.map((m) =>
            String(m._id) === String(msg.matchId)
              ? {
                  ...m,
                  unreadCount: (m.unreadCount || 0) + 1,
                  lastMessagePreview: msg.content.slice(0, 80)
                }
              : m
          )
        );
        return;
      }

      setMessages((prev) => {
        const exists = prev.some(
          (item) =>
            String(item._id) === String(msg._id) ||
            (item.clientId && msg.clientId && item.clientId === msg.clientId)
        );
        if (exists) return prev;
        return [...prev, msg];
      });

      if (String(msg.senderId) !== String(user?._id)) {
        socket.emit('chat:read', { matchId });
      }
    };

    const onTyping = (payload) => {
      if (String(payload.matchId) !== String(matchId)) return;
      if (String(payload.userId) === String(user?._id)) return;
      setTypingUser(payload.isTyping ? payload.name : null);
    };

    const onRead = ({ matchId: readMatchId, readerId, readAt }) => {
      if (String(readMatchId) !== String(matchId)) return;
      setMessages((prev) =>
        prev.map((m) => {
          const alreadyRead = (m.readBy || []).some((r) => String(r.userId) === String(readerId));
          if (alreadyRead) return m;
          return {
            ...m,
            readBy: [...(m.readBy || []), { userId: readerId, readAt }]
          };
        })
      );
    };

    socket.on('chat:message', onMessage);
    socket.on('chat:typing', onTyping);
    socket.on('chat:read', onRead);

    return () => {
      socket.emit('chat:leave', { matchId });
      socket.off('chat:message', onMessage);
      socket.off('chat:typing', onTyping);
      socket.off('chat:read', onRead);
    };
  }, [socket, matchId, user?._id]);

  const handleInputChange = (val) => {
    setInput(val);
    if (!socket || !matchId) return;
    socket.emit('chat:typing', { matchId, isTyping: true });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('chat:typing', { matchId, isTyping: false });
    }, 1500);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const content = input.trim();
    if (!content || !matchId) return;

    const clientId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    setInput('');
    if (socket) {
      socket.emit('chat:typing', { matchId, isTyping: false });
    }

    try {
      const { data } = await api.post(`/matches/${matchId}/messages`, {
        content,
        clientId
      });
      const saved = data.data.message;
      setMessages((prev) => {
        if (prev.some((m) => String(m._id) === String(saved._id) || m.clientId === saved.clientId)) {
          return prev;
        }
        return [...prev, saved];
      });
      setMatches((prev) =>
        prev.map((m) =>
          m._id === matchId ? { ...m, lastMessagePreview: content.slice(0, 80) } : m
        )
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
      setInput(content);
    }
  };

  return (
    <AppLayout>
      <div className="bg-white rounded-3xl border border-slate-200 shadow-card overflow-hidden grid md:grid-cols-12 min-h-[70vh] max-h-[82vh]">
        {/* Sidebar Conversations */}
        <aside
          className={`md:col-span-4 border-r border-slate-200 flex flex-col overflow-hidden ${
            matchId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-slate-200">
            <h1 className="text-lg font-extrabold text-slate-900">Messages</h1>
            <p className="text-xs text-slate-500">Matched teammates</p>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingMatches ? (
              <p className="p-4 text-xs text-slate-500">Loading conversations...</p>
            ) : matches.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No matches yet. Swipe right on builders to unlock chat!
              </div>
            ) : (
              matches.map((m) => {
                const isSelected = m._id === matchId;
                return (
                  <Link
                    key={m._id}
                    to={`/chat/${m._id}`}
                    className={`flex items-center gap-3 p-3.5 hover:bg-slate-50 transition ${
                      isSelected ? 'bg-indigoBrand-light/60' : ''
                    }`}
                  >
                    <Avatar name={m.otherUser?.name} avatarUrl={m.otherUser?.avatarUrl} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {m.otherUser?.name}
                        </p>
                        {m.unreadCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-coral text-white text-[10px] font-bold">
                            {m.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {m.lastMessagePreview || m.event?.name}
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Chat Panel */}
        <section className={`md:col-span-8 flex flex-col overflow-hidden ${!matchId ? 'hidden md:flex' : 'flex'}`}>
          {!activeMatch ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <EmptyState
                icon={MessageSquare}
                title="Select a match to start chatting"
                description="Your real-time messages and read receipts appear here."
              />
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-white">
                <div className="flex items-center gap-3 min-w-0">
                  <Link
                    to="/chat"
                    className="md:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                    aria-label="Back to matches list"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </Link>
                  <Avatar
                    name={activeMatch.otherUser?.name}
                    avatarUrl={activeMatch.otherUser?.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <Link
                      to={`/users/${activeMatch.otherUser?._id}`}
                      className="text-sm font-bold text-slate-900 hover:text-indigoBrand truncate block"
                    >
                      {activeMatch.otherUser?.name}
                    </Link>
                    <p className="text-[11px] text-slate-500 truncate">
                      {activeMatch.event?.name} · {activeMatch.compatibilityScore}% match
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {safeExternalUrl(activeMatch.otherUser?.githubUrl) && (
                    <a
                      href={safeExternalUrl(activeMatch.otherUser.githubUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                      title="GitHub"
                    >
                      <Github className="w-4 h-4" />
                    </a>
                  )}
                  {safeExternalUrl(activeMatch.otherUser?.linkedinUrl) && (
                    <a
                      href={safeExternalUrl(activeMatch.otherUser.linkedinUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                      title="LinkedIn"
                    >
                      <Linkedin className="w-4 h-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setSafetyOpen(true)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Report or Block"
                  >
                    <ShieldAlert className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Message List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface/60">
                {loadingChat ? (
                  <p className="text-xs text-slate-500 text-center py-8">Loading chat history...</p>
                ) : messages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    No messages yet. Say hello and pitch your hackathon idea!
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isMine = String(msg.senderId) === String(user?._id);
                    const readByOther = (msg.readBy || []).some(
                      (r) => String(r.userId) !== String(user?._id)
                    );
                    return (
                      <div
                        key={msg._id || msg.clientId}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            isMine
                              ? 'bg-indigoBrand text-white rounded-br-sm'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        </div>
                        <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-400 px-1">
                          <span>{formatTime(msg.createdAt)}</span>
                          {isMine &&
                            (readByOther ? (
                              <CheckCheck className="w-3.5 h-3.5 text-indigoBrand" title="Read" />
                            ) : (
                              <Check className="w-3.5 h-3.5" title="Sent" />
                            ))}
                        </div>
                      </div>
                    );
                  })
                )}

                {typingUser && (
                  <div className="text-xs text-slate-500 italic px-2">
                    {typingUser} is typing...
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input */}
              <form
                onSubmit={handleSend}
                className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => handleInputChange(e.target.value)}
                  placeholder="Write a message..."
                  maxLength={2000}
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="p-2.5 sm:px-4 rounded-xl bg-coral hover:bg-coral-hover text-white font-semibold text-sm flex items-center gap-1.5 disabled:opacity-50 transition"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      <ReportBlockModal
        isOpen={safetyOpen}
        onClose={() => setSafetyOpen(false)}
        targetUser={activeMatch?.otherUser}
        onBlocked={() => {
          navigate('/chat');
          loadMatches();
        }}
      />
    </AppLayout>
  );
}
