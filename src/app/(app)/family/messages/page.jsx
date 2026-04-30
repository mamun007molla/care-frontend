"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
  Heart, MessageCircle, Send, Stethoscope, User as UserIcon, Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, PageHeader, Spinner,
} from "@/components/ui";
import { errMsg, familyAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn } from "@/lib/utils";


const ROLE_META = {
  ELDERLY: { icon: UserIcon,    color: "text-warn",   label: "Patient" },
  FAMILY:  { icon: Heart,       color: "text-info",   label: "Family"  },
  DOCTOR:  { icon: Stethoscope, color: "text-accent", label: "Doctor"  },
};


export default function MessagesPage() {
  const { user } = useAuthStore();
  const [threads, setThreads] = useState([]);
  const [activePatientId, setActivePatientId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef(null);

  const loadThreads = async () => {
    setLoadingThreads(true);
    try {
      const r = await familyAPI.listThreads();
      setThreads(r.data);
      // Auto-select first thread
      if (!activePatientId && r.data.length > 0) {
        setActivePatientId(r.data[0].patient_id);
      }
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoadingThreads(false);
    }
  };

  useEffect(() => { loadThreads(); }, []);

  const loadMessages = async () => {
    if (!activePatientId) return;
    setLoadingMessages(true);
    try {
      const r = await familyAPI.listMessages(activePatientId);
      setMessages(r.data);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => { loadMessages(); }, [activePatientId]);

  // Auto-refresh messages every 10s for the active thread
  useEffect(() => {
    if (!activePatientId) return;
    const id = setInterval(loadMessages, 10_000);
    return () => clearInterval(id);
  }, [activePatientId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending]);

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!input.trim() || sending || !activePatientId) return;
    const text = input.trim();
    setInput("");

    const optimistic = {
      id: `tmp_${Date.now()}`, thread_id: "tmp",
      sender_id: user.id, sender_name: user.name, sender_role: user.role,
      content: text, created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setSending(true);

    try {
      const r = await familyAPI.sendMessage(activePatientId, text);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimistic.id),
        r.data,
      ]);
      loadThreads();
    } catch (e) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setInput(text);
      toast.error(errMsg(e, "Could not send"));
    } finally {
      setSending(false);
    }
  };

  const activeThread = threads.find((t) => t.patient_id === activePatientId);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Family & Care Team Chat"
        description="Group conversation between the patient, their family, and doctors."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[70vh]">
        {/* Threads list */}
        <div className="md:col-span-1">
          <Card className="h-full flex flex-col">
            <CardHeader>
              <h2 className="font-semibold text-text text-sm">Conversations</h2>
            </CardHeader>
            <div className="flex-1 overflow-y-auto">
              {loadingThreads ? (
                <div className="py-8 flex justify-center"><Spinner size={20} /></div>
              ) : threads.length === 0 ? (
                <div className="p-6 text-center">
                  <Users size={20} className="mx-auto text-muted mb-2" />
                  <p className="text-xs text-muted">
                    {user?.role === "ELDERLY"
                      ? "No conversations yet. Send a message to start."
                      : "No linked patients yet. Connect first from Settings."}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {threads.map((t) => (
                    <li key={t.id}
                        onClick={() => setActivePatientId(t.patient_id)}
                        className={cn(
                          "px-4 py-3 cursor-pointer transition-colors",
                          "hover:bg-surface2",
                          activePatientId === t.patient_id && "bg-accent/10 border-l-2 border-accent"
                        )}>
                      <div className="flex items-start gap-2">
                        <div className="w-8 h-8 rounded-full bg-accent/10 text-accent flex items-center justify-center flex-shrink-0">
                          <Users size={14} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-text truncate">
                            {t.title || (t.patient_name ? `${t.patient_name}'s family` : "Care thread")}
                          </p>
                          <p className="text-xs text-muted mt-0.5">
                            {t.member_count} {t.member_count === 1 ? "member" : "members"}
                          </p>
                          <p className="text-xs text-muted/70 mt-0.5">
                            {formatDistanceToNow(new Date(t.last_message_at), { addSuffix: true })}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>

        {/* Chat area */}
        <div className="md:col-span-2">
          <Card className="h-full flex flex-col">
            {!activePatientId ? (
              <EmptyState
                icon={MessageCircle}
                title="No conversation selected"
                description="Pick one from the left to start chatting."
              />
            ) : (
              <>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Users size={14} className="text-accent" />
                    <h2 className="font-semibold text-text text-sm">
                      {activeThread?.title || `${activeThread?.patient_name}'s family chat`}
                    </h2>
                    <span className="text-xs text-muted">· {activeThread?.member_count} members</span>
                  </div>
                </CardHeader>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {loadingMessages ? (
                    <div className="py-8 flex justify-center"><Spinner /></div>
                  ) : messages.length === 0 ? (
                    <div className="py-8 text-center">
                      <MessageCircle size={24} className="mx-auto text-muted mb-2" />
                      <p className="text-sm text-muted">No messages yet — say hello!</p>
                    </div>
                  ) : (
                    messages.map((m) => (
                      <MessageBubble key={m.id} message={m}
                                      isOwn={m.sender_id === user?.id} />
                    ))
                  )}
                  {sending && (
                    <div className="flex items-center gap-2 text-xs text-muted ml-2">
                      <Spinner size={12} /> Sending…
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <form onSubmit={handleSend}
                      className="border-t border-border p-3 flex gap-2">
                  <input
                    type="text" value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type a message…"
                    disabled={sending} maxLength={4000}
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
    </div>
  );
}


function MessageBubble({ message, isOwn }) {
  const meta = ROLE_META[message.sender_role] || ROLE_META.FAMILY;
  const RIcon = meta.icon;

  return (
    <div className={cn("flex flex-col", isOwn ? "items-end" : "items-start")}>
      {!isOwn && (
        <div className="flex items-center gap-1.5 mb-0.5 ml-1">
          <RIcon size={10} className={meta.color} />
          <span className="text-xs font-medium text-text">{message.sender_name}</span>
          <Badge variant="default">{meta.label}</Badge>
        </div>
      )}
      <div className={cn(
        "max-w-[80%] px-3 py-2 rounded-2xl text-sm",
        isOwn
          ? "bg-accent text-white dark:text-slate-900 rounded-br-sm"
          : "bg-surface2 text-text rounded-bl-sm"
      )}>
        <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
        <p className={cn(
          "text-[10px] mt-0.5",
          isOwn ? "opacity-70" : "text-muted"
        )}>
          {format(new Date(message.created_at), "h:mm a")}
        </p>
      </div>
    </div>
  );
}
