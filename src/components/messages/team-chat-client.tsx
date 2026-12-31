"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  FaArrowLeft,
  FaCommentDots,
  FaMagnifyingGlass,
  FaPaperPlane,
} from "react-icons/fa6";

export type ChatMember = {
  id: string;
  name: string;
  image: string | null;
  jobTitle: string | null;
  role: string;
  department: string | null;
  unreadCount: number;
};

export type ChatMessageItem = {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export function TeamChatClient({
  currentUserId,
  members: initialMembers,
  initialSelectedId,
}: {
  currentUserId: string;
  members: ChatMember[];
  initialSelectedId: string | null;
}) {
  const [members, setMembers] = useState<ChatMember[]>(initialMembers);
  // Take over fresh server data after a live refresh.
  const [seenMembers, setSeenMembers] = useState(initialMembers);
  if (seenMembers !== initialMembers) {
    setSeenMembers(initialMembers);
    setMembers(initialMembers);
  }
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? initialMembers[0]?.id ?? null,
  );
  const [search, setSearch] = useState("");
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [showListOnMobile, setShowListOnMobile] = useState(!initialSelectedId);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedId) ?? null,
    [members, selectedId],
  );

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.jobTitle ?? "").toLowerCase().includes(q) ||
        (m.department ?? "").toLowerCase().includes(q),
    );
  }, [members, search]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;

    const fetchMessages = async () => {
      try {
        const res = await fetch(
          `/api/messages?with=${encodeURIComponent(selectedId)}`,
        );
        if (!res.ok) return;
        const data = (await res.json()) as { messages: ChatMessageItem[] };
        if (active) {
          setMessages(data.messages);
          setMembers((prev) =>
            prev.map((m) =>
              m.id === selectedId ? { ...m, unreadCount: 0 } : m,
            ),
          );
        }
      } catch {
        // Ignore transient network errors during polling
      }
    };

    void fetchMessages();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchMessages();
      }
    }, 4000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !selectedId || sending) return;

    setSending(true);
    setText("");
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: selectedId, body }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { message: ChatMessageItem };
      setMessages((prev) => [...prev, data.message]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-8.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Members Sidebar */}
      <aside
        className={`flex w-full flex-col border-r border-slate-200 bg-slate-50 md:w-80 ${
          showListOnMobile ? "flex" : "hidden md:flex"
        }`}
      >
        <div className="border-b border-slate-200 p-4">
          <h1 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FaCommentDots className="h-4 w-4 text-blue-600" />
            Team Messages
          </h1>
          <div className="relative mt-3">
            <FaMagnifyingGlass className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search member, role..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
          {filteredMembers.length === 0 ? (
            <li className="p-6 text-center text-xs text-slate-400">
              No members found.
            </li>
          ) : (
            filteredMembers.map((m) => {
              const active = m.id === selectedId;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(m.id);
                      setShowListOnMobile(false);
                    }}
                    className={`flex w-full items-center gap-3 p-3.5 text-left transition-colors ${
                      active ? "bg-blue-50" : "hover:bg-white"
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-600 text-xs font-bold text-white">
                      {m.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.image}
                          alt={m.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        m.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {m.name}
                        </span>
                        {m.unreadCount > 0 && (
                          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white">
                            {m.unreadCount}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">
                        {m.jobTitle ?? m.role.replaceAll("_", " ")}
                        {m.department ? ` · ${m.department}` : ""}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </aside>

      {/* Conversation Area */}
      <section
        className={`flex flex-1 flex-col ${
          showListOnMobile ? "hidden md:flex" : "flex"
        }`}
      >
        {selectedMember ? (
          <>
            {/* Chat Header */}
            <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
              <button
                type="button"
                onClick={() => setShowListOnMobile(true)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden"
                aria-label="Back to members"
              >
                <FaArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-600 text-xs font-bold text-white">
                {selectedMember.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedMember.image}
                    alt={selectedMember.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  selectedMember.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-900">
                  {selectedMember.name}
                </div>
                <div className="truncate text-xs text-slate-500">
                  {selectedMember.jobTitle ??
                    selectedMember.role.replaceAll("_", " ")}
                  {selectedMember.department
                    ? ` · ${selectedMember.department}`
                    : ""}
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
              {messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Start a conversation with {selectedMember.name}
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === currentUserId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          isMine
                            ? "rounded-br-sm bg-blue-600 text-white"
                            : "rounded-bl-sm border border-slate-200 bg-white text-slate-900"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {msg.body}
                        </p>
                        <div
                          className={`mt-1 text-right text-[10px] tabular-nums ${
                            isMine ? "text-blue-100" : "text-slate-400"
                          }`}
                        >
                          {msg.createdAt.slice(11, 16)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
            >
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`Message ${selectedMember.name}...`}
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
              >
                <FaPaperPlane className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
            Select a team member to start chatting
          </div>
        )}
      </section>
    </div>
  );
}
