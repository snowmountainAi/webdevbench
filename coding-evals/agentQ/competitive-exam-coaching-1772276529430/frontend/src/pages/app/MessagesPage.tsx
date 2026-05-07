import {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import { useNotificationStore } from "@/stores/notificationStore";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MessageSquare,
  Send,
  ArrowLeft,
  Search,
  Plus,
  Loader2,
  CheckCheck,
  Check as CheckIcon,
  AlertTriangle,
  Copy,
  X,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Conversation {
  other_user_id?: string;
  otherUserId?: string;
  other_user_name?: string;
  otherUserName?: string;
  other_user_role?: string;
  otherUserRole?: string;
  last_message?: string;
  lastMessage?: string;
  last_message_at?: string;
  lastMessageAt?: string;
  unread_count?: number;
  unreadCount?: number;
}

// Normalized conversation
interface NormalizedConversation {
  otherUserId: string;
  otherUserName: string;
  otherUserRole: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  isRead: boolean;
  createdAt: string;
  senderName?: string;
  senderRole?: string;
}

interface MessagesResponse {
  data: Message[];
  total: number;
  page: number;
  limit: number;
}

interface ConversationsResponse {
  data: Conversation[];
}

interface UserItem {
  id: string;
  fullName?: string;
  full_name?: string;
  email?: string;
  role?: string;
  status?: string;
}

interface UsersResponse {
  data: UserItem[];
  total?: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function normalizeConversation(c: Conversation): NormalizedConversation {
  return {
    otherUserId: c.other_user_id ?? c.otherUserId ?? "",
    otherUserName: c.other_user_name ?? c.otherUserName ?? "Unknown",
    otherUserRole: c.other_user_role ?? c.otherUserRole ?? "",
    lastMessage: c.last_message ?? c.lastMessage ?? "",
    lastMessageAt: c.last_message_at ?? c.lastMessageAt ?? "",
    unreadCount: Number(c.unread_count ?? c.unreadCount ?? 0),
  };
}

function formatRelativeTime(dateString: string): string {
  if (!dateString) return "";
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-GB");
}

function formatFullDate(dateString: string): string {
  if (!dateString) return "";
  const date = new Date(dateString);
  return (
    date.toLocaleDateString("en-GB") +
    " " +
    date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
  );
}

function getInitials(name: string): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getRoleAvatarGradient(role: string): string {
  switch (role) {
    case "teacher":
      return "bg-gradient-to-br from-indigo-500 to-blue-600";
    case "parent":
      return "bg-gradient-to-br from-emerald-500 to-teal-600";
    case "admin":
    case "superadmin":
      return "bg-gradient-to-br from-amber-500 to-orange-600";
    default:
      return "bg-gradient-to-br from-gray-500 to-gray-600";
  }
}

function truncateText(text: string, maxLen: number): string {
  if (!text) return "";
  return text.length > maxLen ? text.slice(0, maxLen) + "…" : text;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION VARIANTS
// ═══════════════════════════════════════════════════════════════════════════════

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.04 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.25 } },
};

const bubbleVariants = {
  hidden: { opacity: 0, y: 10, scale: 0.95 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { delay: i * 0.03, duration: 0.25, ease: "easeOut" },
  }),
};

// ═══════════════════════════════════════════════════════════════════════════════
// ERROR MODAL
// ═══════════════════════════════════════════════════════════════════════════════

function ErrorModal({
  open,
  onClose,
  error,
}: {
  open: boolean;
  onClose: () => void;
  error: string;
}) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(error);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            API Error
          </DialogTitle>
          <DialogDescription>
            To fix this error, please copy and paste this error in the coding
            agent chat.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          readOnly
          value={error}
          className="min-h-[200px] font-mono text-xs"
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => void handleCopy()}>
            {copied ? (
              <>
                <CheckIcon className="h-4 w-4 mr-2" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 mr-2" /> Copy Error
              </>
            )}
          </Button>
          <Button onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function MessagesPage() {
  const user = useCurrentUser();
  const currentUserId = user?.id ?? "";
  const currentUserRole = user?.role ?? "parent";

  const decrementMessageCount = useNotificationStore(
    (s) => s.decrementMessageCount
  );

  // ─── State ──────────────────────────────────────────────────────────────────
  const [conversations, setConversations] = useState<NormalizedConversation[]>(
    []
  );
  const [convLoading, setConvLoading] = useState(true);
  const [activeConversation, setActiveConversation] =
    useState<NormalizedConversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [composeText, setComposeText] = useState("");
  const [sending, setSending] = useState(false);
  const [newMsgDialogOpen, setNewMsgDialogOpen] = useState(false);
  const [recipients, setRecipients] = useState<UserItem[]>([]);
  const [recipientLoading, setRecipientLoading] = useState(false);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [apiError, setApiError] = useState<string | null>(null);

  // Mobile layout: show thread or list
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const convRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isInitialLoadRef = useRef(true);

  // ─── Fetch Conversations ────────────────────────────────────────────────────
  const fetchConversations = useCallback(async () => {
    try {
      const result = await api<ConversationsResponse>(
        "/api/messages/conversations"
      );
      const rawList: Conversation[] = result?.data ?? (Array.isArray(result) ? result : []);
      const normalized = rawList.map(normalizeConversation);
      setConversations(normalized);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (isInitialLoadRef.current) {
        // Only show error on initial load, not refresh
        setApiError(`GET /api/messages/conversations\nError: ${message}`);
      }
    } finally {
      setConvLoading(false);
      isInitialLoadRef.current = false;
    }
  }, []);

  useEffect(() => {
    void fetchConversations();

    // Auto-refresh every 30 seconds
    convRefreshRef.current = setInterval(() => {
      void fetchConversations();
    }, 30000);

    return () => {
      if (convRefreshRef.current) clearInterval(convRefreshRef.current);
    };
  }, [fetchConversations]);

  // ─── Fetch Messages for Active Conversation ────────────────────────────────
  const fetchMessages = useCallback(
    async (otherUserId: string) => {
      setMsgLoading(true);
      try {
        const result = await api<MessagesResponse>(
          `/api/messages/conversation/${otherUserId}?page=1&limit=50`
        );
        // Backend returns messages in DESC order, reverse for display
        const data = result?.data ?? [];
        setMessages([...data].reverse());

        // The backend auto-marks messages as read when fetching conversation
        // Update the conversation unread count locally
        setConversations((prev) =>
          prev.map((c) =>
            c.otherUserId === otherUserId ? { ...c, unreadCount: 0 } : c
          )
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setApiError(
          `GET /api/messages/conversation/${otherUserId}\nError: ${message}`
        );
      } finally {
        setMsgLoading(false);
      }
    },
    []
  );

  // Scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // ─── Select a Conversation ─────────────────────────────────────────────────
  const handleSelectConversation = useCallback(
    (conv: NormalizedConversation) => {
      setActiveConversation(conv);
      setMobileShowThread(true);
      void fetchMessages(conv.otherUserId);
    },
    [fetchMessages]
  );

  // ─── Send Message ──────────────────────────────────────────────────────────
  const handleSendMessage = useCallback(async () => {
    if (!composeText.trim() || !activeConversation || sending) return;

    const content = composeText.trim();
    setSending(true);

    try {
      const result = await api<Message>("/api/messages", undefined, {
        method: "POST",
        body: JSON.stringify({
          receiverId: activeConversation.otherUserId,
          content,
        }),
      });

      // Add optimistic message
      const newMsg: Message = {
        id: result?.id ?? `temp-${Date.now()}`,
        senderId: currentUserId,
        receiverId: activeConversation.otherUserId,
        content,
        isRead: false,
        createdAt: result?.createdAt ?? new Date().toISOString(),
      };

      setMessages((prev) => [...prev, newMsg]);
      setComposeText("");

      // Update conversation list with latest message
      setConversations((prev) => {
        const existing = prev.find(
          (c) => c.otherUserId === activeConversation.otherUserId
        );
        if (existing) {
          return prev.map((c) =>
            c.otherUserId === activeConversation.otherUserId
              ? { ...c, lastMessage: content, lastMessageAt: newMsg.createdAt }
              : c
          );
        }
        // New conversation
        return [
          {
            otherUserId: activeConversation.otherUserId,
            otherUserName: activeConversation.otherUserName,
            otherUserRole: activeConversation.otherUserRole,
            lastMessage: content,
            lastMessageAt: newMsg.createdAt,
            unreadCount: 0,
          },
          ...prev,
        ];
      });

      // Auto-resize textarea
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setApiError(
        `POST /api/messages\nBody: ${JSON.stringify({ receiverId: activeConversation.otherUserId, content })}\nError: ${message}`
      );
    } finally {
      setSending(false);
    }
  }, [composeText, activeConversation, sending, currentUserId]);

  // ─── Key Handler for Send ──────────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void handleSendMessage();
      }
    },
    [handleSendMessage]
  );

  // ─── Auto-resize Textarea ─────────────────────────────────────────────────
  const handleTextareaChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setComposeText(e.target.value);
      const el = e.target;
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    },
    []
  );

  // ─── New Message Dialog ────────────────────────────────────────────────────
  const fetchRecipients = useCallback(async () => {
    setRecipientLoading(true);
    try {
      // Admin can fetch users; teachers/parents rely on this too
      // The /api/users endpoint requires admin role, so we try it
      // If it fails (403), we'll show a helpful message
      let url = "/api/users?status=active&limit=100";
      if (currentUserRole === "teacher") {
        url += "&role=parent";
      } else if (currentUserRole === "parent") {
        url += "&role=teacher";
      }
      // admin/superadmin: fetch both teachers and parents
      const result = await api<UsersResponse>(url);
      const data = result?.data ?? (Array.isArray(result) ? (result as UserItem[]) : []);
      // Filter out current user
      setRecipients(data.filter((u) => u.id !== currentUserId));
    } catch {
      // If not admin, try fetching from existing conversations as fallback
      setRecipients([]);
    } finally {
      setRecipientLoading(false);
    }
  }, [currentUserRole, currentUserId]);

  useEffect(() => {
    if (newMsgDialogOpen) {
      void fetchRecipients();
      setRecipientSearch("");
    }
  }, [newMsgDialogOpen, fetchRecipients]);

  const filteredRecipients = useMemo(() => {
    if (!recipientSearch.trim()) return recipients;
    const q = recipientSearch.toLowerCase();
    return recipients.filter((u) => {
      const name = (u.fullName ?? u.full_name ?? u.email ?? "").toLowerCase();
      return name.includes(q);
    });
  }, [recipients, recipientSearch]);

  const handleSelectRecipient = useCallback(
    (recipient: UserItem) => {
      const recipientName =
        recipient.fullName ?? recipient.full_name ?? recipient.email ?? "Unknown";
      const recipientRole = recipient.role ?? "";

      // Check if conversation exists
      const existing = conversations.find(
        (c) => c.otherUserId === recipient.id
      );

      const conv: NormalizedConversation = existing ?? {
        otherUserId: recipient.id,
        otherUserName: recipientName,
        otherUserRole: recipientRole,
        lastMessage: "",
        lastMessageAt: "",
        unreadCount: 0,
      };

      setActiveConversation(conv);
      setMobileShowThread(true);
      setNewMsgDialogOpen(false);

      if (existing) {
        void fetchMessages(recipient.id);
      } else {
        setMessages([]);
      }
    },
    [conversations, fetchMessages]
  );

  // ─── Filtered Conversations ────────────────────────────────────────────────
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    const q = searchQuery.toLowerCase();
    return conversations.filter((c) =>
      c.otherUserName.toLowerCase().includes(q)
    );
  }, [conversations, searchQuery]);

  // ─── Back to List (mobile) ─────────────────────────────────────────────────
  const handleBackToList = useCallback(() => {
    setMobileShowThread(false);
    setActiveConversation(null);
    setMessages([]);
  }, []);

  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER: CONVERSATION LIST (LEFT PANEL)
  // ═══════════════════════════════════════════════════════════════════════════════

  const ConversationList = (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="sticky top-0 z-10 px-4 pt-4 pb-3 backdrop-blur-xl bg-background/80">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <MessageSquare className="h-4 w-4 text-white" />
            </div>
            <h2 className="text-lg font-bold text-foreground">Messages</h2>
          </div>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 rounded-lg hover:bg-primary/10"
            onClick={() => setNewMsgDialogOpen(true)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 rounded-xl bg-muted/50 border-border/30"
          />
        </div>
      </div>

      <Separator className="opacity-50" />

      {/* Conversation Items */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {convLoading ? (
          <div className="p-3 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-xl">
                <Skeleton className="h-11 w-11 rounded-full shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-3">
              <MessageSquare className="h-8 w-8 text-muted-foreground/40" />
            </div>
            <p className="text-sm font-medium text-foreground mb-1">
              No conversations yet
            </p>
            <p className="text-xs text-muted-foreground text-center">
              Start a new conversation!
            </p>
            <Button
              size="sm"
              className="mt-4 rounded-xl"
              onClick={() => setNewMsgDialogOpen(true)}
            >
              <Plus className="h-4 w-4 mr-1" /> New Message
            </Button>
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="p-2 space-y-0.5"
          >
            {filteredConversations.map((conv) => {
              const isActive =
                activeConversation?.otherUserId === conv.otherUserId;

              return (
                <motion.button
                  key={conv.otherUserId}
                  variants={itemVariants}
                  onClick={() => handleSelectConversation(conv)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-all duration-200 relative group",
                    isActive
                      ? "bg-primary/10 border-l-[3px] border-l-indigo-500"
                      : "hover:bg-muted/50"
                  )}
                >
                  {/* Avatar */}
                  <div
                    className={cn(
                      "h-11 w-11 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-md",
                      getRoleAvatarGradient(conv.otherUserRole)
                    )}
                  >
                    {getInitials(conv.otherUserName)}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {conv.otherUserName}
                      </span>
                      <span className="text-[10px] text-muted-foreground/70 shrink-0 ml-2">
                        {formatRelativeTime(conv.lastMessageAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Badge
                          variant="outline"
                          className="text-[9px] px-1 py-0 capitalize font-medium shrink-0"
                        >
                          {conv.otherUserRole}
                        </Badge>
                        <span className="text-xs text-muted-foreground truncate">
                          {truncateText(conv.lastMessage, 40)}
                        </span>
                      </div>
                      {conv.unreadCount > 0 && (
                        <span className="h-5 min-w-5 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center shrink-0 animate-pulse">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER: MESSAGE THREAD (RIGHT PANEL)
  // ═══════════════════════════════════════════════════════════════════════════════

  const MessageThread = activeConversation ? (
    <div className="flex flex-col h-full">
      {/* Thread Header */}
      <div className="shrink-0 flex items-center gap-3 px-4 py-3 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        {/* Back button (mobile only) */}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 md:hidden shrink-0"
          onClick={handleBackToList}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>

        <div
          className={cn(
            "h-9 w-9 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm",
            getRoleAvatarGradient(activeConversation.otherUserRole)
          )}
        >
          {getInitials(activeConversation.otherUserName)}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">
            {activeConversation.otherUserName}
          </p>
          <p className="text-[11px] text-muted-foreground capitalize">
            {activeConversation.otherUserRole}
          </p>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-4">
        {/* Subtle gradient background */}
        <div className="relative">
          {msgLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex",
                    i % 2 === 0 ? "justify-start" : "justify-end"
                  )}
                >
                  <Skeleton
                    className={cn(
                      "rounded-2xl",
                      i % 2 === 0
                        ? "h-12 w-48 rounded-bl-md"
                        : "h-10 w-40 rounded-br-md"
                    )}
                  />
                </div>
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-3">
                <MessageSquare className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <p className="text-sm font-medium text-foreground">
                No messages yet
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Say hello! 👋
              </p>
            </div>
          ) : (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="space-y-2"
            >
              {messages.map((msg, index) => {
                const isMine = msg.senderId === currentUserId;

                return (
                  <motion.div
                    key={msg.id}
                    variants={bubbleVariants}
                    custom={index}
                    className={cn(
                      "flex",
                      isMine ? "justify-end" : "justify-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[75%] px-4 py-2.5 shadow-sm",
                        isMine
                          ? "bg-gradient-to-br from-indigo-500 to-blue-600 text-white rounded-2xl rounded-br-md"
                          : "bg-muted text-foreground rounded-2xl rounded-bl-md"
                      )}
                    >
                      <p className="text-sm whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                      <div
                        className={cn(
                          "flex items-center gap-1 mt-1",
                          isMine ? "justify-end" : "justify-start"
                        )}
                      >
                        <span
                          className={cn(
                            "text-[10px]",
                            isMine
                              ? "text-white/60"
                              : "text-muted-foreground/60"
                          )}
                          title={formatFullDate(msg.createdAt)}
                        >
                          {formatRelativeTime(msg.createdAt)}
                        </span>
                        {isMine && (
                          <span className="text-white/60">
                            {msg.isRead ? (
                              <CheckCheck className="h-3 w-3" />
                            ) : (
                              <CheckIcon className="h-3 w-3" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
              <div ref={messagesEndRef} />
            </motion.div>
          )}
        </div>
      </div>

      {/* Compose Bar */}
      <div className="shrink-0 border-t border-border/50 bg-background/80 backdrop-blur-xl p-4">
        <div className="flex items-end gap-3">
          <textarea
            ref={textareaRef}
            value={composeText}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            className="flex-1 min-h-[40px] max-h-[120px] resize-none rounded-xl border border-border/50 bg-muted/30 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
          />
          <Button
            size="icon"
            disabled={!composeText.trim() || sending}
            onClick={() => void handleSendMessage()}
            className={cn(
              "h-10 w-10 rounded-xl shrink-0 transition-all duration-200",
              composeText.trim()
                ? "bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30"
                : "bg-muted text-muted-foreground"
            )}
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  ) : (
    // No conversation selected
    <div className="flex flex-col items-center justify-center h-full">
      <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center mb-4">
        <MessageSquare className="h-10 w-10 text-muted-foreground/30" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-1">
        Select a conversation
      </h3>
      <p className="text-sm text-muted-foreground">
        Choose a conversation from the left to start messaging
      </p>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER: NEW MESSAGE DIALOG
  // ═══════════════════════════════════════════════════════════════════════════════

  const NewMessageDialog = (
    <Dialog open={newMsgDialogOpen} onOpenChange={setNewMsgDialogOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            New Message
          </DialogTitle>
          <DialogDescription>
            Select a recipient to start a conversation
          </DialogDescription>
        </DialogHeader>

        {/* Search Recipients */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name..."
            value={recipientSearch}
            onChange={(e) => setRecipientSearch(e.target.value)}
            className="pl-9 rounded-xl"
          />
        </div>

        {/* Recipients List */}
        <ScrollArea className="max-h-72">
          {recipientLoading ? (
            <div className="space-y-2 p-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 p-2">
                  <Skeleton className="h-9 w-9 rounded-full" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredRecipients.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <p className="text-sm text-muted-foreground">
                {recipients.length === 0
                  ? "No recipients available. Recipients will be determined by your role and batch assignments."
                  : "No matching recipients found"}
              </p>
            </div>
          ) : (
            <div className="space-y-0.5 p-1">
              {filteredRecipients.map((recipient) => {
                const name =
                  recipient.fullName ??
                  recipient.full_name ??
                  recipient.email ??
                  "Unknown";
                return (
                  <button
                    key={recipient.id}
                    onClick={() => handleSelectRecipient(recipient)}
                    className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left hover:bg-muted/60 transition-colors"
                  >
                    <div
                      className={cn(
                        "h-9 w-9 rounded-full flex items-center justify-center text-white font-bold text-xs shadow-sm",
                        getRoleAvatarGradient(recipient.role ?? "")
                      )}
                    >
                      {getInitials(name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {name}
                      </p>
                      <p className="text-[11px] text-muted-foreground capitalize">
                        {recipient.role ?? ""}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // MAIN RENDER
  // ═══════════════════════════════════════════════════════════════════════════════

  return (
    <>
      <ErrorModal
        open={!!apiError}
        onClose={() => setApiError(null)}
        error={apiError ?? ""}
      />
      {NewMessageDialog}

      <div className="h-[calc(100dvh-8rem)] md:h-[calc(100dvh-7rem)] flex rounded-2xl border border-border/50 bg-card overflow-hidden shadow-lg">
        {/* Left Panel - Conversation List */}
        <div
          className={cn(
            "w-full md:w-80 lg:w-96 md:border-r border-border/50 flex flex-col shrink-0",
            // Mobile: hide if showing thread
            mobileShowThread ? "hidden md:flex" : "flex"
          )}
        >
          {ConversationList}
        </div>

        {/* Right Panel - Message Thread */}
        <div
          className={cn(
            "flex-1 flex flex-col min-w-0",
            // Mobile: hide if NOT showing thread
            !mobileShowThread ? "hidden md:flex" : "flex"
          )}
        >
          {MessageThread}
        </div>
      </div>
    </>
  );
}
