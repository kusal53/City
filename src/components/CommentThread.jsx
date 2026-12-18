import { useState } from "react";
import { ThumbsUp, Reply, MessageSquare, ShieldCheck, Send, X } from "lucide-react";
import { timeAgo, initials } from "../lib/storage";

function Avatar({ name, url, isOfficial }) {
  if (url) {
    return <img src={url} alt={name} className="w-9 h-9 rounded-full object-cover" />;
  }
  return <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold ${isOfficial ? "bg-violet-600 text-white" : "bg-violet-100 text-violet-700"}`}>{isOfficial ? <ShieldCheck size={18} /> : initials(name)}</div>;
}

function CommentCard({ comment, isReply = false, isVoted, onUpvote, onReplyClick }) {
  const isOfficial = comment.author_role === "authority";

  return (
    <div className={isOfficial ? "rounded-2xl border border-violet-200 bg-white p-4" : isReply ? "rounded-xl bg-gray-50 border border-gray-100 p-4" : "p-4"}>
      {isOfficial && (
        <div className="mb-3 inline-flex items-center gap-1 rounded-full bg-violet-600 px-3 py-1 text-[11px] font-semibold tracking-wide text-white">
          <ShieldCheck size={14} />
          OFFICIAL RESPONSE
        </div>
      )}

      <div className="flex items-start gap-3">
        <Avatar name={comment.author_name} url={comment.author_avatar_url} isOfficial={isOfficial} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <span className="font-semibold text-gray-900 text-sm">{comment.author_name}</span>
            {isOfficial && <ShieldCheck size={14} className="text-emerald-500" />}
          </div>
          <p className="text-xs text-gray-400">
            {comment.author_role_label}
            {comment.author_role_label ? " · " : ""}
            {timeAgo(comment.created_at)}
          </p>

          <p className="mt-2 text-sm text-gray-700 leading-relaxed wrap-break-word">{comment.body}</p>

          <div className="mt-3 flex items-center gap-5 text-xs">
            <button onClick={() => onUpvote(comment.id)} className={`flex items-center gap-1 hover:text-violet-600 ${isVoted ? "text-violet-600" : "text-gray-500"}`}>
              <ThumbsUp size={14} className={isVoted ? "fill-violet-600" : ""} />
              <span className="font-semibold text-violet-600">{comment.upvotes}</span>
            </button>
            <button onClick={() => onReplyClick(comment)} className="flex items-center gap-1 text-gray-500 hover:text-violet-600">
              <Reply size={14} />
              Reply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-12 h-12 rounded-full bg-violet-50 flex items-center justify-center mb-3">
        <MessageSquare size={20} className="text-violet-600" />
      </div>
      <p className="text-sm font-medium text-gray-700">No comments yet</p>
      <p className="text-xs text-gray-400 mt-1">Be the first to respond to this complaint.</p>
    </div>
  );
}

const SORT_TABS = [
  { key: "top", label: "Most voted" },
  { key: "new", label: "Newest" },
  { key: "officials", label: "Officials" },
];

export default function CommentThread({ comments = [], currentUser, onSubmitComment, onUpvote }) {
  const [sort, setSort] = useState("top");
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const topLevel = comments.filter((c) => !c.parent_comment_id);
  const repliesOf = (id) => comments.filter((c) => c.parent_comment_id === id);

  let sorted = [...topLevel];
  if (sort === "top") sorted.sort((a, b) => b.upvotes - a.upvotes);
  if (sort === "new") sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  if (sort === "officials") sorted = sorted.filter((c) => c.author_role === "authority");

  function isVoted(comment) {
    return Boolean(comment.upvoted);
  }

  async function handleSubmit() {
    if (!draft.trim() || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await onSubmitComment(draft.trim(), { parentId: replyTo?.id ?? null });
      setDraft("");
      setReplyTo(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-gray-100">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-900">Comments</h2>
        <span className="text-xs text-gray-400 bg-gray-50 rounded-full px-3 py-1">
          {comments.length} {comments.length === 1 ? "reply" : "replies"}
        </span>
      </div>

      <div className="flex gap-2 px-5 pt-4">
        {SORT_TABS.map((tab) => (
          <button key={tab.key} onClick={() => setSort(tab.key)} className={`text-xs font-medium px-3 py-1.5 rounded-full border ${sort === tab.key ? "bg-violet-600 text-white border-violet-600" : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"}`}>
            {tab.label}
          </button>
        ))}
      </div>

      <div className="px-5 py-2 divide-y divide-gray-100">
        {sorted.length === 0 ? (
          <EmptyState />
        ) : (
          sorted.map((c) => (
            <div key={c.id} className="py-3">
              <CommentCard comment={c} isVoted={isVoted(c)} onUpvote={onUpvote} onReplyClick={setReplyTo} />
              {repliesOf(c.id).length > 0 && (
                <div className="ml-12 mt-2 space-y-2">
                  {repliesOf(c.id).map((r) => (
                    <CommentCard key={r.id} comment={r} isReply isVoted={isVoted(r)} onUpvote={onUpvote} onReplyClick={setReplyTo} />
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className="border-t border-gray-100 px-5 py-4">
        {replyTo && (
          <div className="flex items-center justify-between text-xs text-violet-600 bg-violet-50 rounded-lg px-3 py-1.5 mb-2">
            <span>Replying to {replyTo.author_name}</span>
            <button onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="text-gray-400 hover:text-gray-600">
              <X size={14} />
            </button>
          </div>
        )}
        {error && <p className="text-xs text-red-500 mb-2">{error}</p>}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-violet-600 text-white flex items-center justify-center text-xs font-semibold shrink-0">{currentUser.initials}</div>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSubmit()} placeholder="Write a comment..." className="flex-1 min-w-0 text-sm bg-gray-50 rounded-full px-4 py-2.5 outline-none focus:ring-2 focus:ring-violet-200" />
          <button onClick={handleSubmit} disabled={submitting || !draft.trim()} aria-label="Post comment" className="w-10 h-10 rounded-full bg-violet-600 text-white flex items-center justify-center disabled:opacity-40 shrink-0">
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
