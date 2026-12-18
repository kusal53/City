import { Link } from "react-router-dom";
import { MapPin, ThumbsUp, MessageSquare } from "lucide-react";
import { categoryOf, statusLabel, timeAgo } from "../lib/storage";

const statusStyles = {
  pending: "bg-amber-50 text-amber-600",
  in_progress: "bg-blue-50 text-blue-600",
  resolved: "bg-emerald-50 text-emerald-600",
};

export function StatusPill({ status }) {
  return <span className={`text-[11px] font-semibold px-3 py-1 rounded-full shrink-0 ${statusStyles[status]}`}>{statusLabel(status).toUpperCase()}</span>;
}

function ReportCard({ report, onUpvote }) {
  const { icon: Icon, label } = categoryOf(report.category);
  const voted = report.upvoted;
  const replies = report.comment_count;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4 flex items-start gap-4">
      <div className="w-11 h-11 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
        <Icon size={20} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <Link to={`/comment/${report.id}`} className="font-semibold text-gray-900 hover:text-violet-700 wrap-break-word">
            {report.title}
          </Link>
          <StatusPill status={report.status} />
        </div>

        <p className="flex items-center gap-1 text-xs text-gray-400 mt-1">
          <MapPin size={14} className="shrink-0" />
          <span className="truncate">{report.location}</span>
        </p>

        {report.photos.length > 0 && (
          <div className="flex gap-2 mt-3">
            {report.photos.slice(0, 3).map((photo, index) => (
              <img key={index} src={photo} alt={`${report.title} photo ${index + 1}`} className="w-14 h-14 rounded-xl object-cover" />
            ))}
          </div>
        )}

        <div className="flex items-center flex-wrap gap-4 mt-3 text-xs text-gray-400">
          <span className="font-semibold text-violet-600">{report.ticket_id}</span>
          <span>{label}</span>
          <span>{timeAgo(report.created_at)}</span>

          <button onClick={() => onUpvote(report.id)} className={`flex items-center gap-1 hover:text-violet-600 ${voted ? "text-violet-600" : "text-gray-500"}`}>
            <ThumbsUp size={14} className={voted ? "fill-violet-600" : ""} />
            {report.upvotes}
          </button>

          <Link to={`/comment/${report.id}`} className="flex items-center gap-1 text-gray-500 hover:text-violet-600">
            <MessageSquare size={14} />
            {replies}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ReportCard;
