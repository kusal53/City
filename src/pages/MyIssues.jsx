import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PlusCircle, ClipboardList } from "lucide-react";
import Sidebar from "../components/Sidebar";
import ReportCard from "../components/ReportCard";
import { getUser, getReports, getReportStats, toggleReportUpvote, STATUSES } from "../lib/storage";


function MyIssues() {
  const user = getUser();
  const [reports, setReports] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, in_progress: 0, resolved: 0, total: 0 });
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const status = searchParams.get("status") || "all";

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getReports({ scope: "mine", status }), getReportStats()])
      .then(([list, stats]) => {
        if (!active) return;
        setReports(list);
        setCounts(stats);
        setError("");
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [status]);

  useEffect(() => {
    let active = true;
    const receive = (event) => {
      const relevant = (event.detail || []).some((notification) => reports.some((report) => Number(report.id) === Number(notification.report_id)));
      if (!relevant) return;
      Promise.all([getReports({ scope: "mine", status }), getReportStats()])
        .then(([list, stats]) => {
          if (!active) return;
          setReports(list);
          setCounts(stats);
        })
        .catch((err) => active && setError(err.message));
    };
    window.addEventListener("ck-notifications", receive);
    return () => {
      active = false;
      window.removeEventListener("ck-notifications", receive);
    };
  }, [reports, status]);

  async function handleUpvote(id) {
    try {
      const result = await toggleReportUpvote(id);
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, ...result } : r)));
    } catch (err) {
      setError(err.message);
    }
  }

  const tabs = [{ key: "all", label: "All" }, ...STATUSES];

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />

      <main className="flex-1 min-w-0 p-6 pb-24 md:pb-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Issues</h1>
            <p className="text-sm text-gray-400 mt-1">Every report you have filed in {user.ward}.</p>
          </div>
          <Link to="/newReport" className="flex items-center gap-2 bg-purple-700 text-white font-semibold px-4 py-2.5 rounded-2xl hover:bg-purple-800 transition-colors shrink-0">
            <PlusCircle size={18} />
            <span className="hidden sm:inline">New Report</span>
          </Link>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {tabs.map((tab) => (
            <button key={tab.key} onClick={() => setSearchParams(tab.key === "all" ? {} : { status: tab.key })} className={`text-xs font-medium px-3 py-1.5 rounded-full border ${status === tab.key ? "bg-violet-600 text-white border-violet-600" : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"}`}>
              {tab.label}
              <span className="ml-1.5 opacity-70">{tab.key === "all" ? counts.total : counts[tab.key]}</span>
            </button>
          ))}
        </div>

        {error && <p className="text-sm text-red-500 mb-4">{error}</p>}

        {loading ? (
          <div className="bg-white border border-gray-100 rounded-2xl py-16 text-center">
            <p className="text-sm text-gray-400">Loading your reports...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-white border border-gray-100 rounded-2xl py-16 text-center">
            <div className="w-12 h-12 rounded-full bg-violet-50 flex items-center justify-center mx-auto mb-3">
              <ClipboardList size={20} className="text-violet-600" />
            </div>
            <p className="text-sm font-medium text-gray-700">Nothing here yet</p>
            <p className="text-xs text-gray-400 mt-1">Reports you file will show up here with their status.</p>
            <Link to="/newReport" className="inline-block mt-4 bg-purple-700 text-white text-sm font-semibold px-5 py-2.5 rounded-2xl hover:bg-purple-800 transition-colors">
              File a report
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((report) => (
              <ReportCard key={report.id} report={report} onUpvote={handleUpvote} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default MyIssues;
