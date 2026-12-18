import { useEffect, useState } from "react";
import { Wrench, Loader2 } from "lucide-react";
import { STATUSES, updateReportStatus, statusLabel } from "../lib/storage";

// The panel a ward officer uses to move a report along. Residents never see it, and
// the API checks the role and the ward again on every call, so this is the
// convenience rather than the rule.
function StatusControl({ report, onUpdated }) {
  const [choice, setChoice] = useState(report.status);
  const [summary, setSummary] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    setChoice(report.status);
    setSummary("");
    setDone("");
    setError("");
  }, [report.id, report.status]);

  const changed = choice !== report.status;
  const needsSummary = choice === "resolved";

  async function handleSave() {
    setError("");
    setDone("");

    if (needsSummary && !summary.trim()) {
      return setError("Say what was done before marking this resolved.");
    }

    setSaving(true);
    try {
      const updated = await updateReportStatus(report.id, choice, summary.trim());
      onUpdated(updated);
      setSummary("");
      setDone(`Everyone following this report has been told it is now ${statusLabel(updated.status)}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-4">
      <div className="flex items-center gap-2 mb-1">
        <Wrench size={16} className="text-violet-600" />
        <h3 className="text-sm font-bold text-gray-900">Ward officer controls</h3>
      </div>
      <p className="text-xs text-gray-400 mb-4">The report owner and ward participants receive an in-app update. The report owner also receives email when email updates are enabled.</p>

      <div className="flex flex-wrap gap-2">
        {STATUSES.map((status) => (
          <button
            key={status.key}
            type="button"
            onClick={() => setChoice(status.key)}
            disabled={saving}
            className={`text-xs font-semibold px-4 py-2 rounded-full border transition-colors disabled:opacity-60 ${
              choice === status.key ? "bg-violet-600 border-violet-600 text-white" : "bg-white border-gray-200 text-gray-600 hover:border-violet-300 hover:text-violet-700"
            }`}
          >
            {status.label}
            {report.status === status.key && " (now)"}
          </button>
        ))}
      </div>

      {needsSummary && changed && (
        <div className="mt-4">
          <label className="text-xs font-semibold text-gray-500 tracking-wide">WHAT WAS DONE</label>
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            maxLength={200}
            rows={2}
            disabled={saving}
            placeholder="Pothole filled and road resurfaced."
            className="w-full border border-gray-200 bg-violet-50/40 rounded-xl p-3 mt-1 text-sm outline-none focus:border-violet-400 resize-none disabled:opacity-60"
          />
          <p className="text-xs text-gray-400 text-right">{summary.length}/200</p>
        </div>
      )}

      {error && <p className="text-sm text-red-500 mt-3">{error}</p>}
      {done && <p className="text-sm text-emerald-600 mt-3">{done}</p>}

      {changed && (
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center justify-center gap-2 w-full bg-violet-600 text-white text-sm font-semibold py-2.5 rounded-xl mt-4 hover:bg-violet-700 transition-colors disabled:opacity-60"
        >
          {saving && <Loader2 size={15} className="animate-spin" />}
          {saving ? "Updating..." : `Move to ${statusLabel(choice)}`}
        </button>
      )}
    </div>
  );
}

export default StatusControl;
