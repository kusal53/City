import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, X } from "lucide-react";
import { markNotificationRead } from "../lib/storage";

export default function LiveNotificationToast() {
  const [notification, setNotification] = useState(null);
  const location = useLocation();

  useEffect(() => {
    const receive = (event) => {
      const latest = [...(event.detail || [])].sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id - a.id,
      )[0];
      if (latest) setNotification(latest);
    };

    window.addEventListener("ck-notifications", receive);
    return () => window.removeEventListener("ck-notifications", receive);
  }, []);

  useEffect(() => {
    if (!notification) return undefined;
    const timer = window.setTimeout(() => setNotification(null), 8000);
    return () => window.clearTimeout(timer);
  }, [notification]);

  useEffect(() => {
    if (location.pathname === "/notifications") setNotification(null);
  }, [location.pathname]);

  if (!notification || location.pathname === "/notifications") return null;

  return (
    <div className="fixed right-4 top-4 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-violet-100 bg-white p-4 shadow-xl" role="status" aria-live="polite">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
          <Bell size={18} />
        </div>
        <Link
          to={notification.report_id ? `/comment/${notification.report_id}` : "/notifications"}
          onClick={() => {
            markNotificationRead(notification.id).catch(() => {});
            setNotification(null);
          }}
          className="min-w-0 flex-1"
        >
          <p className="text-sm font-semibold text-gray-900">{notification.title}</p>
          <p className="mt-1 text-xs text-gray-500">{notification.body}</p>
          <p className="mt-2 text-xs font-semibold text-violet-600">View update</p>
        </Link>
        <button
          type="button"
          onClick={() => setNotification(null)}
          aria-label="Dismiss notification"
          className="text-gray-400 hover:text-gray-700"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
