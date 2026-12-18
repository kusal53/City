import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Settings, Bell, ShieldCheck, Lock, KeyRound, UserCog, MessageSquare, Building2, Check, LogOut, ChevronRight, Landmark } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Modal from "../components/Modal";
import { getUser, getSettings, getWards, saveSettings, updateUser, setTwoFactorPin, changePassword, signOut, formatDate } from "../lib/storage";

function Toggle({ checked, onChange, label }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`w-11 h-6 rounded-full relative transition-colors shrink-0 ${checked ? "bg-violet-600" : "bg-gray-200"}`}>
      <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${checked ? "translate-x-5" : "translate-x-0"}`} />
    </button>
  );
}

// A row inside a settings card
function SettingRow({ icon, title, subtitle, subtitleColor, right, onClick }) {
  const content = (
    <>
      <div className="w-9 h-9 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">{icon}</div>
      <div className="flex-1 min-w-0 text-left">
        <p className="text-sm font-semibold text-gray-900">{title}</p>
        <p className={`text-xs mt-0.5 ${subtitleColor || "text-gray-400"}`}>{subtitle}</p>
      </div>
      {right}
    </>
  );

  if (onClick) {
    return (
      <button onClick={onClick} className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-gray-50">
        {content}
      </button>
    );
  }
  return <div className="flex items-center gap-3 px-4 py-3.5">{content}</div>;
}

// Notifications / Privacy & Security
function SettingsCard({ icon, label, children }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2 text-violet-600">
        {icon}
        <h3 className="text-xs font-bold tracking-wide">{label}</h3>
      </div>
      <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-100">{children}</div>
    </div>
  );
}

function OptionList({ options, value, onSelect }) {
  return (
    <div className="divide-y divide-gray-100">
      {options.map((option) => (
        <button key={option.value} onClick={() => onSelect(option.value)} className={`w-full flex items-center justify-between px-1 py-3 text-sm text-left ${value === option.value ? "text-violet-600 font-semibold" : "text-gray-700 hover:text-violet-600"}`}>
          {option.label}
          {value === option.value && <Check size={18} />}
        </button>
      ))}
    </div>
  );
}

export default function AccountSettings() {
  const navigate = useNavigate();
  const [user, setUser] = useState(getUser);
  const [settings, setSettings] = useState(getSettings);
  const [browserPermission, setBrowserPermission] = useState(() => typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported");
  const [wards, setWards] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    getWards()
      .then(setWards)
      .catch((err) => setError(err.message));
  }, []);

  async function update(changes) {
    if (changes.push_notifications === true) return enableBrowserNotifications();

    try {
      setSettings(await saveSettings(changes));
    } catch (err) {
      setNotice("");
      setError(err.message);
    }
  }

  async function enableBrowserNotifications() {
    setError("");
    setNotice("");

    if (!("Notification" in window)) {
      setError("This browser does not support desktop notifications. Live alerts will still appear in the app.");
      return;
    }

    try {
      const permission = browserPermission === "default"
        ? await Notification.requestPermission()
        : browserPermission;
      setBrowserPermission(permission);
      if (permission !== "granted") {
        setError(permission === "denied"
          ? "Browser notifications are blocked for this site. Allow them in your browser settings, then try again."
          : "Allow browser notifications to receive desktop alerts.");
        return;
      }

      setSettings(await saveSettings({ push_notifications: true }));
      setNotice("Browser alerts are enabled. Keep ComplainKendra open to receive live desktop notifications.");
    } catch (err) {
      setError(err.message);
    }
  }

  function closeDialog() {
    setDialog(null);
    setPasswordForm({ current: "", next: "", confirm: "" });
    setPin("");
    setError("");
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setError("");
    if (passwordForm.next.length < 8) return setError("Your new password must be at least 8 characters.");
    if (passwordForm.next !== passwordForm.confirm) return setError("The two passwords do not match.");
    try {
      setUser(await changePassword(passwordForm.current, passwordForm.next));
      setNotice("Your password has been updated.");
      closeDialog();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleTwoFactor(e) {
    e.preventDefault();
    setError("");
    if (pin.length !== 6) return setError("Choose a 6-digit PIN.");
    try {
      setUser(await setTwoFactorPin(pin));
      setNotice("Two-factor verification is now active.");
      closeDialog();
    } catch (err) {
      setError(err.message);
    }
  }

  async function disableTwoFactor() {
    try {
      setUser(await setTwoFactorPin(null));
      setNotice("Two-factor verification has been turned off.");
      closeDialog();
    } catch (err) {
      setError(err.message);
    }
  }

  async function changeWard(wardId) {
    try {
      const updated = await updateUser({
        first_name: user.first_name,
        last_name: user.last_name,
        mobile: user.mobile,
        area: user.area,
        bio: user.bio,
        ward_id: wardId,
      });
      setUser(updated);
      setNotice(`Your default ward is now ${updated.ward}.`);
      closeDialog();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
    } finally {
      navigate("/login", { replace: true });
    }
  }

  const twoFactorOn = user.two_factor_enabled;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* ---------------- Compoenent Sidebar attached  ---------------- */}
      <Sidebar />

      {/* ---------------- Main content ---------------- */}
      <main className="flex-1 min-w-0 px-6 md:px-10 py-6 pb-24 md:pb-10">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-purple-700 text-white flex items-center justify-center">
              <Landmark size={18} />
            </div>
            <span className="font-semibold text-gray-900">ComplainKendra</span>
          </div>
          <Link to="/notifications" aria-label="Notifications" className="w-9 h-9 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100">
            <Bell size={18} />
          </Link>
        </div>

        <h1 className="text-2xl font-bold text-gray-900">Account settings</h1>
        <p className="text-sm text-gray-400 mt-1 mb-6">Manage your civic profile and app preferences.</p>

        {notice && <p className="text-sm text-emerald-600 bg-emerald-50 rounded-xl px-4 py-3 mb-6">{notice}</p>}
        {error && !dialog && <p className="text-sm text-red-500 bg-red-50 rounded-xl px-4 py-3 mb-6">{error}</p>}

        {/* Security banner */}
        <div className="flex items-center gap-4 bg-violet-50 rounded-2xl px-5 py-4 mb-8">
          <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-violet-600 shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-wide text-violet-600">SECURITY STATUS</p>
            <p className="text-sm font-bold text-gray-900">{twoFactorOn ? "Profile fully secured" : "Add a second layer of security"}</p>
            <p className="text-xs text-gray-500">{twoFactorOn ? "2FA is currently active on your account." : "Two-factor verification is off for this account."}</p>
          </div>
        </div>

        {/* Settings columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <SettingsCard icon={<Bell size={14} />} label="NOTIFICATIONS">
            <SettingRow icon={<Bell size={18} />} title="Browser notifications" subtitle="Live desktop alerts while ComplainKendra is open" right={<div className="flex items-center gap-3"><Toggle label="Browser notifications" checked={settings.push_notifications} onChange={(v) => update({ push_notifications: v })} />{browserPermission !== "granted" && <button type="button" onClick={enableBrowserNotifications} className="text-xs font-semibold text-violet-600 hover:text-violet-800">Enable</button>}</div>} />
            <SettingRow icon={<Mail size={18} />} title="Email updates" subtitle="Receipts, status and discussion updates for your reports" right={<Toggle label="Email updates" checked={settings.email_updates} onChange={(v) => update({ email_updates: v })} />} />
            <SettingRow icon={<MessageSquare size={18} />} title="SMS alerts" subtitle="SMS delivery is not configured" right={<span className="text-xs text-gray-400">Unavailable</span>} />
          </SettingsCard>

          <SettingsCard icon={<Lock size={14} />} label="PRIVACY & SECURITY">
            <SettingRow icon={<Lock size={18} />} title="Change password" subtitle={user.password_changed_at ? `Last changed ${formatDate(user.password_changed_at)}` : "Never changed"} right={<ChevronRight size={18} className="text-gray-300" />} onClick={() => setDialog("password")} />
            <SettingRow icon={<KeyRound size={18} />} title="Two-factor auth" subtitle={twoFactorOn ? "Currently enabled" : "Currently disabled"} subtitleColor={twoFactorOn ? "text-emerald-500 font-medium" : "text-gray-400"} right={<ChevronRight size={18} className="text-gray-300" />} onClick={() => setDialog("twoFactor")} />
            {user.role === "authority" ? (
              <SettingRow icon={<Building2 size={18} />} title="Assigned ward" subtitle={`${user.ward} · Set during account setup`} right={<span className="text-xs text-gray-400">Assigned</span>} />
            ) : (
              <SettingRow icon={<Building2 size={18} />} title="Default ward" subtitle={user.ward} right={<ChevronRight size={18} className="text-gray-300" />} onClick={() => setDialog("ward")} />
            )}
          </SettingsCard>
        </div>

        {/* Sign out */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-2 text-violet-600">
              <Settings size={14} />
              <h3 className="text-xs font-bold tracking-wide">ACCOUNT</h3>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100">
              <SettingRow icon={<UserCog size={18} />} title="Edit profile" subtitle={user.role === "authority" ? "Name, photo and area" : "Name, photo, area and ward"} right={<ChevronRight size={18} className="text-gray-300" />} onClick={() => navigate("/profile")} />
            </div>
          </div>

          <button onClick={handleSignOut} className="flex items-center gap-3 bg-red-50 rounded-2xl px-4 py-4 h-fit hover:bg-red-100 text-left">
            <div className="w-9 h-9 rounded-lg bg-red-100 text-red-500 flex items-center justify-center shrink-0">
              <LogOut size={18} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-red-500">Sign out</p>
              <p className="text-xs text-red-400">You will be logged out of your account</p>
            </div>
            <ChevronRight size={18} className="text-red-300" />
          </button>
        </div>
      </main>

      {dialog === "password" && (
        <Modal title="Change password" onClose={closeDialog}>
          <form onSubmit={handleChangePassword}>
            <label className="text-xs font-semibold text-gray-500 tracking-wide">CURRENT PASSWORD</label>
            <input type="password" value={passwordForm.current} onChange={(e) => setPasswordForm((p) => ({ ...p, current: e.target.value }))} className="w-full bg-gray-100 rounded-xl px-4 py-3 mt-1 mb-4 outline-none" />

            <label className="text-xs font-semibold text-gray-500 tracking-wide">NEW PASSWORD</label>
            <input type="password" value={passwordForm.next} onChange={(e) => setPasswordForm((p) => ({ ...p, next: e.target.value }))} className="w-full bg-gray-100 rounded-xl px-4 py-3 mt-1 mb-4 outline-none" />

            <label className="text-xs font-semibold text-gray-500 tracking-wide">CONFIRM NEW PASSWORD</label>
            <input type="password" value={passwordForm.confirm} onChange={(e) => setPasswordForm((p) => ({ ...p, confirm: e.target.value }))} className="w-full bg-gray-100 rounded-xl px-4 py-3 mt-1 mb-6 outline-none" />

            {error && <p className="text-sm text-red-500 mb-4">{error}</p>}

            <button type="submit" className="w-full bg-purple-700 text-white font-semibold py-3 rounded-xl hover:bg-purple-800">
              Update password
            </button>
          </form>
        </Modal>
      )}

      {dialog === "twoFactor" && (
        <Modal title="Two-factor verification" onClose={closeDialog}>
          {twoFactorOn ? (
            <>
              <p className="text-sm text-gray-500 mb-6">A 6-digit PIN is requested every time you sign in. You can turn this off or set a new PIN.</p>
              <form onSubmit={handleTwoFactor}>
                <label className="text-xs font-semibold text-gray-500 tracking-wide">NEW PIN</label>
                <input type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="w-full bg-gray-100 rounded-xl px-4 py-3 mt-1 mb-4 outline-none tracking-widest" />
                {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
                <div className="flex gap-3">
                  <button type="button" onClick={disableTwoFactor} className="flex-1 border border-gray-200 rounded-xl py-3 font-semibold text-red-500 hover:bg-red-50">
                    Turn off
                  </button>
                  <button type="submit" className="flex-1 bg-purple-700 text-white rounded-xl py-3 font-semibold hover:bg-purple-800">
                    Update PIN
                  </button>
                </div>
              </form>
            </>
          ) : (
            <form onSubmit={handleTwoFactor}>
              <p className="text-sm text-gray-500 mb-6">Choose a 6-digit PIN. You will be asked for it every time you sign in on this device.</p>
              <label className="text-xs font-semibold text-gray-500 tracking-wide">VERIFICATION PIN</label>
              <input type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="w-full bg-gray-100 rounded-xl px-4 py-3 mt-1 mb-6 outline-none tracking-widest" />
              {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
              <button type="submit" className="w-full bg-purple-700 text-white font-semibold py-3 rounded-xl hover:bg-purple-800">
                Turn on two-factor
              </button>
            </form>
          )}
        </Modal>
      )}

      {dialog === "ward" && (
        <Modal title="Default ward" onClose={closeDialog}>
          {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
          {wards.length === 0 ? (
            <p className="text-sm text-gray-400">Loading wards...</p>
          ) : (
            <OptionList options={wards.map((w) => ({ value: w.id, label: w.name }))} value={user.ward_id} onSelect={changeWard} />
          )}
        </Modal>
      )}
    </div>
  );
}
