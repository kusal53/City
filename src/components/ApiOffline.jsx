import { WifiOff, RefreshCw } from "lucide-react";

function ApiOffline({ onRetry, retrying }) {
  return (
    <div className="border border-amber-200 bg-amber-50 rounded-xl p-4 mb-4">
      <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
        <WifiOff size={16} />
        The app cannot reach its API
      </div>
      <p className="text-sm text-amber-800/80 mt-1">
        Signing in and creating an account both need the PHP server. Start it from the project folder with <span className="font-mono">npm start</span>, then retry.
      </p>
      <button type="button" onClick={onRetry} disabled={retrying} className="flex items-center gap-2 text-sm font-semibold text-amber-900 mt-3 hover:underline disabled:opacity-60">
        <RefreshCw size={14} className={retrying ? "animate-spin" : ""} />
        {retrying ? "Checking..." : "Retry"}
      </button>
    </div>
  );
}

export default ApiOffline;
