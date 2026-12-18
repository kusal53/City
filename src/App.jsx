import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { loadSession, getUser, getSettings, getPendingEmail, getNotificationUpdates, markNotificationRead } from "./lib/storage";
import RequireAuth from "./components/RequireAuth";
import RequireAuthority from "./components/RequireAuthority";
import LiveNotificationToast from "./components/LiveNotificationToast";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import Dashboard from "./pages/Dashboard";
import AuthorityDashboard from "./pages/AuthorityDashboard";
import MyIssues from "./pages/MyIssues";
import NewReport from "./pages/NewReport";
import Comment from "./pages/Comment";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";
import AccountSettings from "./pages/AccountSettings";

const NOTIFICATION_POLL_MS = 5000;
const BACKGROUND_NOTIFICATION_POLL_MS = 15000;

// Where the app opens. A sign-up that was left waiting on its code picks up where it
// stopped rather than starting over at the sign-in form.
function landingPath() {
  if (getUser()) return getUser().role === "authority" ? "/authority" : "/dashboard";
  if (getPendingEmail()) return "/verify-email";
  return "/login";
}

function DashboardEntry() {
  return getUser()?.role === "authority" ? <Navigate to="/authority" replace /> : <Dashboard />;
}

function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadSession()
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  // PHP commits alerts to MySQL. This short cursor poll keeps the feed and badge
  // current and can raise a browser notification while the app is in the background.
  useEffect(() => {
    if (!ready) return;

    let active = true;
    let polling = false;
    let cursor = null;
    let observedUserId = null;
    let lastPollAt = 0;

    const check = async () => {
      const user = getUser();
      if (!user) {
        cursor = null;
        observedUserId = null;
        return;
      }

      const userId = Number(user.id);
      if (observedUserId !== userId) {
        observedUserId = userId;
        cursor = null;
      }

      if (polling) return;
      if (document.visibilityState === "hidden" && Date.now() - lastPollAt < BACKGROUND_NOTIFICATION_POLL_MS) return;

      polling = true;
      lastPollAt = Date.now();
      try {
        const data = await getNotificationUpdates(cursor);
        if (!active) return;
        cursor = data.cursor;

        if (data.notifications.length) {
          window.dispatchEvent(new CustomEvent("ck-notifications", { detail: data.notifications }));

          if (getSettings().push_notifications && document.visibilityState === "hidden" && "Notification" in window && Notification.permission === "granted") {
            for (const notification of data.notifications) {
              const desktop = new Notification(notification.title, {
                body: notification.body,
                icon: "/favicon.svg",
                tag: `ck-${notification.id}`,
              });
              desktop.onclick = () => {
                window.focus();
                markNotificationRead(notification.id)
                  .catch(() => {})
                  .finally(() => window.location.assign(notification.report_id ? `/comment/${notification.report_id}` : "/notifications"));
              };
            }
          }
        }
      } catch {
        // A brief network or sign-in transition failure is recovered on the next poll.
      } finally {
        polling = false;
      }
    };

    check();
    const timer = setInterval(check, NOTIFICATION_POLL_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("ck-change", check);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("ck-change", check);
    };
  }, [ready]);

  if (!ready) return <div className="min-h-screen bg-gray-50" />;

  return (
    <BrowserRouter>
      <LiveNotificationToast />
      <Routes>
        <Route path="/" element={<Navigate to={landingPath()} replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgotPassword" element={<ForgotPassword />} />

        <Route path="/dashboard" element={<RequireAuth><DashboardEntry /></RequireAuth>} />
        <Route path="/authority" element={<RequireAuth><RequireAuthority><AuthorityDashboard /></RequireAuthority></RequireAuth>} />
        <Route path="/my-issues" element={<RequireAuth><MyIssues /></RequireAuth>} />
        <Route path="/newReport" element={<RequireAuth><NewReport /></RequireAuth>} />
        <Route path="/comment/:id" element={<RequireAuth><Comment /></RequireAuth>} />
        <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="/accountSetting" element={<RequireAuth><AccountSettings /></RequireAuth>} />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
