import { useState } from "react";
import {
  Check,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Pencil,
  Search,
  Trash2,
  X,
  Pin,
} from "lucide-react";
import type { Chat } from "@/lib/ai/chats";

const day = (time: number) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (time >= start.getTime()) return "Today";
  if (time >= start.getTime() - 864e5) return "Yesterday";
  if (time >= start.getTime() - 6 * 864e5) return "This week";
  return "Earlier";
};

const when = (time: number) =>
  new Date(time).toLocaleString(
    [],
    day(time) === "Today" || day(time) === "Yesterday"
      ? { hour: "2-digit", minute: "2-digit" }
      : { day: "numeric", month: "short" },
  );

/** A chat name that turns into a text box. */
export function Rename({
  name,
  onSave,
  onCancel,
}: {
  name: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(name);
  const save = () => (value.trim() ? onSave(value.trim().slice(0, 60)) : onCancel());
  return (
    <span className="ai-rename">
      <input
        autoFocus
        aria-label="Chat name"
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") save();
          if (e.key === "Escape") onCancel();
        }}
      />
      <button type="button" aria-label="Save name" onClick={save}>
        <Check size={15} />
      </button>
      <button type="button" aria-label="Cancel" onClick={onCancel}>
        <X size={15} />
      </button>
    </span>
  );
}

export function ChatList({
  chats,
  total,
  active,
  search,
  onSearch,
  marked,
  onMarked,
  onOpen,
  onNew,
  onRename,
  onRemove,
  onPin,
}: {
  /** Matching chats, newest first. */
  chats: Chat[];
  total: number;
  active: string | null;
  search: string;
  onSearch: (value: string) => void;
  /** Ticked chats while selecting, otherwise null. */
  marked: string[] | null;
  onMarked: (ids: string[] | null) => void;
  onOpen: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, name: string) => void;
  onRemove: (ids: string[], title: string) => void;
  onPin: (id: string) => void;
}) {
  const [editing, setEditing] = useState("");
  const mark = (id: string) =>
    onMarked(marked!.includes(id) ? marked!.filter((x) => x !== id) : [...marked!, id]);
  let group = "";
  return (
    <div className="ai-body ai-chats">
      <label className="ai-search">
        <Search size={15} />
        <input
          type="search"
          aria-label="Search chats"
          placeholder="Search chats…"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
        />
      </label>
      <div className="ai-chats-bar">
        <b>
          {marked
            ? `${marked.length} selected`
            : `${chats.length} chat${chats.length === 1 ? "" : "s"}`}
        </b>
        {marked ? (
          <span>
            <button
              type="button"
              className="ai-btn"
              onClick={() => onMarked(chats.map((c) => c.id))}
            >
              Select all
            </button>
            <button
              type="button"
              className="ai-btn ai-btn-danger"
              disabled={!marked.length}
              onClick={() =>
                onRemove(marked, `Delete ${marked.length} chat${marked.length === 1 ? "" : "s"}?`)
              }
            >
              <Trash2 size={13} /> Delete
            </button>
            <button type="button" className="ai-btn" onClick={() => onMarked(null)}>
              Done
            </button>
          </span>
        ) : (
          <span>
            {total > 0 && (
              <button type="button" className="ai-btn" onClick={() => onMarked([])}>
                <Check size={13} /> Select
              </button>
            )}
            <button type="button" className="ai-btn ai-btn-main" onClick={onNew}>
              <MessageSquare size={13} /> New chat
            </button>
          </span>
        )}
      </div>
      {!chats.length && <p className="ai-muted">{total ? "No chat matches." : "No chats yet."}</p>}
      {[...chats]
        .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
        .map((c, i) => {
          const section = c.pinned ? "Pinned" : day(c.updated);
          const heading = section !== group ? (group = section) : "";
          const last = [...c.messages].reverse().find((m) => m.text && !m.prompt)?.text ?? "";
          const Icon = c.noteId ? FileText : LayoutDashboard;
          return (
            <div
              key={c.id}
              className="ai-chat-item"
              style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }}
            >
              {heading && <h4>{heading}</h4>}
              <div
                className="ai-chat-card"
                data-active={c.id === active}
                data-marked={marked?.includes(c.id)}
                data-tint={c.title.length % 5}
              >
                {marked ? (
                  <input
                    type="checkbox"
                    aria-label={`Select chat ${c.title}`}
                    checked={marked.includes(c.id)}
                    onChange={() => mark(c.id)}
                  />
                ) : (
                  <i>
                    <Icon size={17} />
                  </i>
                )}
                {editing === c.id ? (
                  <Rename
                    name={c.title}
                    onCancel={() => setEditing("")}
                    onSave={(name) => {
                      onRename(c.id, name);
                      setEditing("");
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="ai-chat-open"
                    onClick={() => (marked ? mark(c.id) : onOpen(c.id))}
                  >
                    <span>
                      <b>{c.title}</b>
                      <time>{when(c.updated)}</time>
                    </span>
                    <p>
                      {last
                        .replace(/```\w*|\[[ xX]\]|-{2,}|[*_`#|]+/g, "")
                        .replace(/\s+/g, " ")
                        .slice(0, 120) || "No messages yet"}
                    </p>
                    <span>
                      <em>{c.noteTitle}</em>
                      <small>
                        {c.messages.length} message{c.messages.length === 1 ? "" : "s"}
                      </small>
                    </span>
                  </button>
                )}
                {!marked && editing !== c.id && (
                  <span className="ai-chat-tools">
                    <button
                      type="button"
                      aria-label={`${c.pinned ? "Unpin" : "Pin"} chat ${c.title}`}
                      aria-pressed={!!c.pinned}
                      title={c.pinned ? "Unpin" : "Pin to the top"}
                      onClick={() => onPin(c.id)}
                    >
                      <Pin size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Rename chat ${c.title}`}
                      title="Rename"
                      onClick={() => setEditing(c.id)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete chat ${c.title}`}
                      title="Delete"
                      onClick={() => onRemove([c.id], "Delete this chat?")}
                    >
                      <Trash2 size={14} />
                    </button>
                  </span>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
