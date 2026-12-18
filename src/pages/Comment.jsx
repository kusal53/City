import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, MapPin, ThumbsUp, CheckCircle2 } from "lucide-react";
import Sidebar from "../components/Sidebar";
import { StatusPill } from "../components/ReportCard";
import CommentThread from "../components/CommentThread";
import StatusControl from "../components/StatusControl";
import { getUser, fullName, initials, getReport, getReportHistory, getComments, addComment, toggleCommentUpvote, toggleReportUpvote, categoryOf, timeAgo, formatDate, statusLabel } from "../lib/storage";

function Comment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = getUser();
  const [report, setReport] = useState(null);
  const [comments, setComments] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentUser = { id: user.id, name: fullName(user), initials: initials(fullName(user)) };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setReport(null);

    const refresh = () => Promise.all([getReport(id), getComments(id), getReportHistory(id)])
      .then(([found, list, events]) => {
        if (!active) return;
        setReport(found);
        setComments(list);
        setHistory(events);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));

    refresh();
    const receive = (event) => {
      if ((event.detail || []).some((notification) => Number(notification.report_id) === Number(id))) refresh();
    };
    window.addEventListener("ck-notifications", receive);

    return () => {
      active = false;
      window.removeEventListener("ck-notifications", receive);
    };
  }, [id]);

  async function handleStatusUpdated(updated) {
    setReport(updated);
    try {
      setHistory(await getReportHistory(updated.id));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpvoteReport() {
    try {
      const result = await toggleReportUpvote(report.id);
      setReport((prev) => ({ ...prev, ...result }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSubmitComment(body, options) {
    setComments(await addComment(report.id, body, options));
    setReport((prev) => ({ ...prev, comment_count: prev.comment_count + 1 }));
  }

  async function handleUpvoteComment(commentId) {
    try {
      setComments(await toggleCommentUpvote(commentId));
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar />
        <main className="flex-1 min-w-0 p-6 pb-24 md:pb-6">
          <div className="bg-white border border-gray-100 rounded-2xl py-16 text-center max-w-2xl mx-auto">
            <p className="text-sm text-gray-400">Loading this report...</p>
          </div>
        </main>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar />
        <main className="flex-1 min-w-0 p-6 pb-24 md:pb-6">
          <div className="bg-white border border-gray-100 rounded-2xl py-16 text-center max-w-2xl mx-auto">
            <p className="text-sm font-medium text-gray-700">This report is no longer available</p>
            <p className="text-xs text-gray-400 mt-1">{error || "It may have been removed."}</p>
            <Link to="/dashboard" className="inline-block mt-4 bg-purple-700 text-white text-sm font-semibold px-5 py-2.5 rounded-2xl hover:bg-purple-800 transition-colors">
              Back to dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const { icon: Icon, label } = categoryOf(report.category);

  // An officer only runs the reports in their own ward. The API enforces both halves
  // of this again, so a resident who forces the panel open still gets nowhere.
  const canSetStatus = user.role === "authority" && Number(user.ward_id) === Number(report.ward_id);

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />

      <main className="flex-1 min-w-0 p-6 pb-24 md:pb-6">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-4 mb-6">
            <button onClick={() => navigate(-1)} aria-label="Go back" className="text-gray-700">
              <ArrowLeft size={20} />
            </button>
            <h1 className="text-lg font-bold text-gray-900">{canSetStatus ? "Review report" : "Report discussion"}</h1>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-4">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                <Icon size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-bold text-gray-900 wrap-break-word">{report.title}</h2>
                  <StatusPill status={report.status} />
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  <span className="font-semibold text-violet-600">{report.ticket_id}</span> · {label} · {report.author_name} · {timeAgo(report.created_at)}
                </p>
              </div>
            </div>

            {report.description && <p className="text-sm text-gray-700 leading-relaxed mt-4 wrap-break-word">{report.description}</p>}

            {report.photos.length > 0 && (
              <div className="grid grid-cols-4 gap-3 mt-4">
                {report.photos.map((photo, index) => (
                  <img key={index} src={photo} alt={`${report.title} photo ${index + 1}`} className="aspect-square w-full object-cover rounded-xl" />
                ))}
              </div>
            )}

            <p className="flex items-center gap-1.5 text-xs text-gray-400 mt-4">
              <MapPin size={14} className="shrink-0" />
              <span className="truncate">{report.location}</span>
            </p>

            {report.status === "resolved" && (
              <div className="flex items-start gap-3 bg-emerald-50 rounded-xl px-4 py-3 mt-4">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{report.resolution_summary}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {report.resolved_by} · {formatDate(report.resolved_at)}
                  </p>
                </div>
              </div>
            )}

            {error && <p className="text-sm text-red-500 mt-4">{error}</p>}

            <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-100">
              <button onClick={handleUpvoteReport} className={`flex items-center gap-1.5 text-xs font-semibold hover:text-violet-600 ${report.upvoted ? "text-violet-600" : "text-gray-500"}`}>
                <ThumbsUp size={14} className={report.upvoted ? "fill-violet-600" : ""} />
                {report.upvotes} {report.upvoted ? "upvoted" : "upvote"}
              </button>
            </div>
          </div>

          {canSetStatus && <StatusControl report={report} onUpdated={handleStatusUpdated} />}

          <section className="bg-white rounded-2xl border border-gray-100 p-5 mb-4" aria-labelledby="status-history-title">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 id="status-history-title" className="text-sm font-bold text-gray-900">Status history</h3>
              <span className="text-xs text-gray-400">{history.length} {history.length === 1 ? "event" : "events"}</span>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-gray-400">Status changes made after tracking was enabled will appear here.</p>
            ) : (
              <ol className="space-y-3">
                {history.map((event) => (
                  <li key={event.id} className="flex gap-3">
                    <span className="w-2 h-2 rounded-full bg-violet-500 mt-1.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm text-gray-700">
                        {event.from_status
                          ? <><strong>{event.actor_name}</strong> changed this from {statusLabel(event.from_status)} to <strong>{statusLabel(event.to_status)}</strong></>
                          : <>Report submitted as <strong>{statusLabel(event.to_status)}</strong></>}
                      </p>
                      {event.resolution_summary && <p className="text-xs text-gray-500 mt-1">Resolution: {event.resolution_summary}</p>}
                      <p className="text-xs text-gray-400 mt-1">{event.actor_role === "authority" ? "Ward officer" : event.actor_name} · {new Date(event.created_at).toLocaleString()}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <CommentThread comments={comments} currentUser={currentUser} onSubmitComment={handleSubmitComment} onUpvote={handleUpvoteComment} />
        </div>
      </main>
    </div>
  );
}

export default Comment;
