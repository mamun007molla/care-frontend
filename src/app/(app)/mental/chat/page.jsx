"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
  Brain, Heart, Lock, MessageSquare, Plus, Send, Sparkles, Stethoscope,
  Trash2, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, Modal, PageHeader, Spinner,
} from "@/components/ui";
import { errMsg, mentalAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn } from "@/lib/utils";


const PERSONAS = [
  {
    val: "FRIENDLY_COMPANION",
    label: "Friendly Companion",
    description: "Warm, supportive everyday conversation",
    icon: Heart,
    color: "text-warn",
  },
  {
    val: "MENTAL_HEALTH_COACH",
    label: "Mental Health Coach",
    description: "CBT-style mood check-ins and coping techniques",
    icon: Brain,
    color: "text-accent",
  },
];


export default function ChatPage() {
  const { user } = useAuthStore();

  // Chat is patient-only — block everyone else
  if (user && user.role !== "ELDERLY") {
    return (
      <div className="space-y-4">
        <PageHeader title="AI Companion" />
        <Card className="border-info/30 bg-info/5">
          <CardBody className="text-center py-10">
            <Lock size={32} className="mx-auto text-info mb-3" />
            <h2 className="font-semibold text-text">Chat is private</h2>
            <p className="text-sm text-muted mt-2 max-w-md mx-auto">
              The AI companion is only available to patients. Chat history isn't
              shared with doctors or family — it's a private space to talk.
            </p>
          </CardBody>
        </Card>
      </div>
    );
  }

  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const [showNewModal, setShowNewModal] = useState(false);
  const messagesEndRef = useRef(null);

  // Load sessions list
  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      const r = await mentalAPI.listSessions();
      setSessions(r.data);
      // Auto-select most recent if no active
      if (!activeId && r.data.length > 0) {
        setActiveId(r.data[0].id);
      }
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => { loadSessions(); }, []);

  // Load messages when active session changes
  useEffect(() => {
    if (!activeId) { setMessages([]); return; }
    setLoadingMessages(true);
    mentalAPI.listMessages(activeId)
      .then((r) => setMessages(r.data))
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoadingMessages(false));
  }, [activeId]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending]);

  const handleNewSession = async (persona) => {
    try {
      const r = await mentalAPI.createSession(persona);
      setShowNewModal(false);
      await loadSessions();
      setActiveId(r.data.id);
      setMessages([]);
    } catch (e) { toast.error(errMsg(e)); }
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!input.trim() || sending || !activeId) return;
    const text = input.trim();
    setInput("");

    // Optimistic user message
    const optimisticUser = {
      id: `tmp_${Date.now()}`, session_id: activeId, role: "USER",
      content: text, created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      const r = await mentalAPI.sendMessage(activeId, text);
      // Replace optimistic with real, append assistant
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        r.data.user_message,
        r.data.assistant_message,
      ]);
      // Reload sessions list to update timestamps
      loadSessions();
    } catch (e) {
      // Roll back optimistic message
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setInput(text);
      toast.error(errMsg(e, "Could not send"));
    } finally {
      setSending(false);
    }
  };

  const handleDeleteSession = async (id) => {
    if (!confirm("Delete this conversation? Cannot be undone.")) return;
    try {
      await mentalAPI.deleteSession(id);
      toast.success("Deleted");
      if (activeId === id) setActiveId(null);
      await loadSessions();
    } catch (e) { toast.error(errMsg(e)); }
  };

  const activeSession = sessions.find((s) => s.id === activeId);

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI Companion"
        description="A private space to talk. Choose a persona, share what's on your mind."
      />

      <Card className="bg-info/5 border-info/30">
        <CardBody>
          <div className="flex items-start gap-2">
            <Lock size={14} className="text-info flex-shrink-0 mt-0.5" />
            <p className="text-xs text-text">
              <span className="font-semibold">Private conversation.</span>{" "}
              <span className="text-muted">
                Your chat is not shared with doctors or family. AI may make mistakes —
                please don't rely on it for medical advice.
              </span>
            </p>
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[70vh]">
        {/* Sessions list */}
        <div className="md:col-span-1">
          <Card className="h-full flex flex-col">
            <CardHeader className="flex items-center justify-between">
              <h2 className="font-semibold text-text text-sm">Conversations</h2>
              <Button size="sm" onClick={() => setShowNewModal(true)}>
                <Plus size={12} /> New
              </Button>
            </CardHeader>
            <div className="flex-1 overflow-y-auto">
              {loadingSessions ? (
                <div className="py-8 flex justify-center"><Spinner size={20} /></div>
              ) : sessions.length === 0 ? (
                <div className="p-6 text-center">
                  <MessageSquare size={20} className="mx-auto text-muted mb-2" />
                  <p className="text-xs text-muted">
                    Tap "New" to start your first chat
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {sessions.map((s) => {
                    const persona = PERSONAS.find((p) => p.val === s.persona);
                    const PIcon = persona?.icon || MessageSquare;
                    return (
                      <li key={s.id}
                          onClick={() => setActiveId(s.id)}
                          className={cn(
                            "px-4 py-3 cursor-pointer transition-colors group",
                            "hover:bg-surface2",
                            activeId === s.id && "bg-accent/10 border-l-2 border-accent"
                          )}>
                        <div className="flex items-start gap-2">
                          <PIcon size={14} className={cn(persona?.color || "text-muted", "flex-shrink-0 mt-0.5")} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-text truncate">
                              {s.title || "New conversation"}
                            </p>
                            <p className="text-xs text-muted mt-0.5">
                              {persona?.label} · {s.message_count} {s.message_count === 1 ? "msg" : "msgs"}
                            </p>
                            <p className="text-xs text-muted/70 mt-0.5">
                              {formatDistanceToNow(new Date(s.last_message_at), { addSuffix: true })}
                            </p>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDeleteSession(s.id); }}
                            className="p-1 rounded text-muted hover:text-danger hover:bg-danger/10 opacity-0 group-hover:opacity-100"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>
        </div>

        {/* Chat area */}
        <div className="md:col-span-2">
          <Card className="h-full flex flex-col">
            {!activeId ? (
              <EmptyState
                icon={MessageSquare}
                title="No conversation selected"
                description='Pick one from the left or tap "New".'
              />
            ) : (
              <>
                {/* Header */}
                <CardHeader className="flex items-center gap-2">
                  {activeSession && (() => {
                    const p = PERSONAS.find((x) => x.val === activeSession.persona);
                    const PIcon = p?.icon || MessageSquare;
                    return (
                      <>
                        <PIcon size={14} className={p?.color} />
                        <h2 className="font-semibold text-text text-sm">
                          {activeSession.title || "New conversation"}
                        </h2>
                        <Badge variant="default">{p?.label}</Badge>
                      </>
                    );
                  })()}
                </CardHeader>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {loadingMessages ? (
                    <div className="py-8 flex justify-center"><Spinner /></div>
                  ) : messages.length === 0 ? (
                    <div className="py-8 text-center">
                      <Sparkles size={24} className="mx-auto text-accent mb-2" />
                      <p className="text-sm text-muted">
                        Say hello to start the conversation.
                      </p>
                    </div>
                  ) : (
                    messages.map((m) => <MessageBubble key={m.id} message={m} />)
                  )}
                  {sending && (
                    <div className="flex items-center gap-2 text-xs text-muted ml-2">
                      <Spinner size={12} /> Thinking…
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <form onSubmit={handleSend}
                      className="border-t border-border p-3 flex gap-2">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type a message…"
                    disabled={sending}
                    maxLength={4000}
                    className="flex-1 px-3 py-2 text-sm rounded-lg bg-surface2
                               border border-border focus:border-accent
                               focus:outline-none text-text"
                  />
                  <Button type="submit" loading={sending} disabled={!input.trim()}>
                    <Send size={14} />
                  </Button>
                </form>
              </>
            )}
          </Card>
        </div>
      </div>

      {/* New session modal — pick persona */}
      <Modal
        open={showNewModal} onClose={() => setShowNewModal(false)}
        title="Choose a companion" maxWidth="max-w-lg"
      >
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Pick how you'd like the AI to talk with you in this conversation.
          </p>
          {PERSONAS.map((p) => {
            const PIcon = p.icon;
            return (
              <button
                key={p.val}
                onClick={() => handleNewSession(p.val)}
                className="w-full text-left p-4 rounded-xl border border-border
                           hover:border-accent hover:bg-accent/5 transition-colors
                           flex items-start gap-3"
              >
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0",
                  "bg-surface2", p.color
                )}>
                  <PIcon size={18} />
                </div>
                <div>
                  <p className="font-medium text-text">{p.label}</p>
                  <p className="text-xs text-muted mt-0.5">{p.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}


function MessageBubble({ message }) {
  const isUser = message.role === "USER";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div className={cn(
        "max-w-[80%] px-3 py-2 rounded-2xl text-sm",
        isUser
          ? "bg-accent text-white dark:text-slate-900 rounded-br-sm"
          : "bg-surface2 text-text rounded-bl-sm"
      )}>
        <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
        {message.ai_fallback_used && !isUser && (
          <p className="text-[10px] mt-1 opacity-60">via fallback</p>
        )}
      </div>
    </div>
  );
}
