import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, Search, SlidersHorizontal, Clock, RefreshCw, CheckCircle2, ArrowRight, MapPin, Users } from "lucide-react";
import Sidebar from "../components/Sidebar";
import ReportCard from "../components/ReportCard";
import { getUser, fullName, initials, getReports, getReportStats, getNotifications, toggleReportUpvote, CATEGORIES, STATUSES } from "../lib/storage";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function Dashboard() {
  const navigate = useNavigate();
  const user = getUser();
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState({ pending: 0, in_progress: 0, resolved: 0, ward: 0 });
  const [unread, setUnread] = useState(0);
  const [query, setQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getReportStats().then(setStats).catch((err) => setError(err.message));
    getNotifications()
      .then((data) => setUnread(data.unread))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      getReports({ scope: "ward", status, category, q: query.trim(), limit: 20 })
        .then((list) => {
          if (!active) return;
          setReports(list);
          setError("");
        })
        .catch((err) => active && setError(err.message))
        .finally(() => active && setLoading(false));
    }, query.trim() ? 300 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [status, category, query]);

  useEffect(() => {
    let active = true;
    const receive = (event) => {
      const reportIds = (event.detail || []).map((notification) => notification.report_id).filter(Boolean);
      if (!reportIds.length) return;
      Promise.all([
        getReports({ scope: "ward", status, category, q: query.trim(), limit: 20 }),
        getReportStats(),
      ]).then(([list, nextStats]) => {
        if (!active) return;
        setReports(list);
        setStats(nextStats);
      }).catch((err) => active && setError(err.message));
    };
    window.addEventListener("ck-notifications", receive);
    return () => {
      active = false;
      window.removeEventListener("ck-notifications", receive);
    };
  }, [status, category, query]);

  async function handleUpvote(id) {
    try {
      const result = await toggleReportUpvote(id);
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, ...result } : r)));
    } catch (err) {
      setError(err.message);
    }
  }

  const stat = [
    { key: "pending", icon: Clock, value: stats.pending, label: "Pending" },
    { key: "in_progress", icon: RefreshCw, value: stats.in_progress, label: "In Progress" },
    { key: "resolved", icon: CheckCircle2, value: stats.resolved, label: "Resolved" },
    { key: "ward", icon: Users, value: stats.ward, label: "In your ward" },
  ];

  const chip = (isActive) => `text-xs font-medium px-3 py-1.5 rounded-full border transition-colors ${isActive ? "bg-violet-600 text-white border-violet-600" : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"}`;

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />

      <main className="flex-1 min-w-0 p-6 pb-24 md:pb-6">
        {/* Welcome Board */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-4 min-w-0">
            <Link to="/profile" className="w-12 h-12 rounded-2xl bg-purple-100 flex items-center justify-center overflow-hidden shrink-0">
              {user.avatar_url ? <img src={user.avatar_url} alt={fullName(user)} className="w-full h-full object-cover" /> : <span className="text-purple-700 font-bold">{initials(fullName(user))}</span>}
            </Link>
            <div className="min-w-0">
              <p className="text-sm text-gray-400">{greeting()}</p>
              <h1 className="text-xl font-bold text-gray-900 truncate">{fullName(user)}</h1>
              <p className="flex items-center gap-1.5 text-xs text-gray-400 mt-0.5">
                <MapPin size={14} className="text-violet-600 shrink-0" />
                <span className="truncate">{[user.area, user.ward, user.city].filter(Boolean).join(" · ")}</span>
              </p>
            </div>
          </div>

          <Link to="/notifications" aria-label="Notifications" className="relative flex items-center justify-center h-12 w-12 rounded-2xl border border-gray-200 bg-white text-gray-500 hover:text-violet-600 hover:border-violet-200 transition-colors shrink-0">
            <Bell size={20} />
            {unread > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">{unread}</span>}
          </Link>
        </div>

        {/* Search Bar */}
        <div className="bg-white rounded-2xl border border-gray-100 px-4 py-3 flex items-center gap-3 mb-4">
          <Search size={20} className="text-gray-400 shrink-0" />
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search complaints or areas" className="flex-1 min-w-0 outline-none text-gray-700 placeholder-gray-400" />
          <button onClick={() => setShowFilters((prev) => !prev)} aria-label="Filters" className={`shrink-0 transition-colors ${showFilters ? "text-violet-600" : "text-gray-400 hover:text-violet-600"}`}>
            <SlidersHorizontal size={20} />
          </button>
        </div>

        {showFilters && (
          <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-6">
            <p className="text-xs font-bold tracking-wide text-gray-400 mb-2">STATUS</p>
            <div className="flex flex-wrap gap-2 mb-4">
              {[{ key: "all", label: "All" }, ...STATUSES].map((s) => (
                <button key={s.key} onClick={() => setStatus(s.key)} className={chip(status === s.key)}>
                  {s.label}
                </button>
              ))}
            </div>
            <p className="text-xs font-bold tracking-wide text-gray-400 mb-2">CATEGORY</p>
            <div className="flex flex-wrap gap-2">
              {[{ key: "all", label: "All" }, ...CATEGORIES].map((c) => (
                <button key={c.key} onClick={() => setCategory(c.key)} className={chip(category === c.key)}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Progress INFO */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stat.map(({ key, icon: Icon, value, label }) => (
            <button key={key} onClick={() => navigate(key === "ward" ? "/dashboard" : `/my-issues?status=${key}`)} className="bg-white border border-gray-100 rounded-2xl p-4 text-left hover:border-violet-200 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center mb-3">
                <Icon size={20} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">{value}</h2>
              <p className="text-sm text-gray-400">{label}</p>
            </button>
          ))}
        </div>

        {/* Quick Report Menu */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-gray-900">Quick Report</h2>
          <Link to="/newReport" className="flex items-center gap-1.5 text-sm font-medium text-purple-700 hover:underline">
            See All
            <ArrowRight size={18} />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          {CATEGORIES.map(({ key, label, icon: Icon }) => (
            <Link key={key} to={`/newReport?category=${key}`} className="bg-white border border-gray-100 rounded-2xl p-4 flex flex-col items-center gap-2 hover:border-violet-200 transition-colors">
              <div className="w-11 h-11 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center">
                <Icon size={20} />
              </div>
              <span className="text-xs font-bold tracking-wide text-gray-800 uppercase">{label}</span>
            </Link>
          ))}
        </div>

        {/* Recent Work */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-gray-900">Recent Near You</h2>
          <span className="text-xs text-gray-400">
            {reports.length} {reports.length === 1 ? "report" : "reports"}
          </span>
        </div>

        {error && <p className="text-sm text-red-500 mb-4">{error}</p>}

        {loading ? (
          <div className="bg-white border border-gray-100 rounded-2xl py-12 text-center">
            <p className="text-sm text-gray-400">Loading reports...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-white border border-gray-100 rounded-2xl py-12 text-center">
            <div className="w-12 h-12 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center mx-auto mb-3">
              <Search size={20} />
            </div>
            <p className="text-sm font-medium text-gray-700">No reports match your search</p>
            <p className="text-xs text-gray-400 mt-1">Try a different term or clear the filters.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {reports.slice(0, 8).map((report) => (
              <ReportCard key={report.id} report={report} onUpvote={handleUpvote} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default Dashboard;
