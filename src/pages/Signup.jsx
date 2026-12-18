import { useEffect, useState } from "react";
import { Landmark, Mail, Lock, User, Smartphone, MapPin, Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { signUp, getWards, emailProblem, nameProblem, mobileProblem, isApiOffline } from "../lib/storage";
import ApiOffline from "../components/ApiOffline";

function Signup() {
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", mobile: "", ward_id: "", password: "", confirm: "" });
  const [wards, setWards] = useState([]);
  const [wardStatus, setWardStatus] = useState("loading");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(isApiOffline);
  const [checking, setChecking] = useState(false);
  const navigate = useNavigate();

  // The ward list is the first thing this page needs from the API, so loading it
  // doubles as the check for whether the API is running at all.
  function loadWards() {
    setWardStatus("loading");
    return getWards()
      .then((list) => {
        setWards(list);
        setForm((prev) => ({ ...prev, ward_id: prev.ward_id || String(list[2]?.id || list[0]?.id || "") }));
        setWardStatus(list.length ? "ready" : "empty");
        setOffline(false);
      })
      .catch((err) => {
        setWardStatus("error");
        setOffline(Boolean(err.offline));
      });
  }

  // loadWards returns a promise, so it cannot be the effect callback itself —
  // React would mistake the promise for a cleanup function.
  useEffect(() => {
    loadWards();
  }, []);

  async function retryConnection() {
    setChecking(true);
    await loadWards();
    setChecking(false);
  }

  const wardProblem = wardStatus === "error" || wardStatus === "empty";

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.first_name.trim() || !form.last_name.trim()) return setError("Enter your first and last name.");

    const problem = nameProblem(form.first_name, form.last_name) || emailProblem(form.email) || mobileProblem(form.mobile);
    if (problem) return setError(problem);

    if (!form.ward_id) return setError(wardProblem ? "The ward list has not loaded, so an account cannot be created yet." : "Choose the ward you live in.");
    if (form.password.length < 8) return setError("Your password must be at least 8 characters.");
    if (form.password !== form.confirm) return setError("The two passwords do not match.");

    setSubmitting(true);
    try {
      // The account is not usable yet. It is created inactive and a code is on its way
      // to the address, so the next stop is the confirmation screen, not the dashboard.
      await signUp({ ...form, ward_id: Number(form.ward_id) });
      navigate("/verify-email", { replace: true });
    } catch (err) {
      setOffline(Boolean(err.offline));
      if (!err.offline) setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-gray-100 min-h-screen">
      <div className="bg-white p-4 flex items-center gap-3 shadow-sm relative z-2">
        <Landmark size={50} strokeWidth={2} className="p-3 rounded-2xl bg-purple-800 text-white" />
        <h1 className="text-2xl font-bold text-purple-600">ComplainKendra</h1>
      </div>

      <div className="flex justify-center items-start pt-10 px-4">
        <div className="flex flex-col items-center w-full max-w-md">
          <div className="bg-purple-500 rounded-4xl shadow-lg w-full pt-30 pb-24 px-8 flex flex-col items-center relative -top-30 z-1">
            <div className="bg-white/10 border border-white/30 rounded-2xl p-3 mb-4">
              <Landmark size={40} strokeWidth={2} className="text-white" />
            </div>
            <h2 className="text-3xl font-bold text-white">Create account</h2>
            <p className="text-white/80 mt-1">Follow issues in your ward.</p>
          </div>

          <form onSubmit={handleSubmit} className="bg-white rounded-4xl shadow-lg w-full p-8 -mt-16 relative z-3 -top-30">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 tracking-wide">FIRST NAME</label>
                <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-4">
                  <User size={18} className="text-purple-500" />
                  <input type="text" value={form.first_name} onChange={(e) => update("first_name", e.target.value)} placeholder="Rahul" className="w-full min-w-0 outline-none bg-transparent" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 tracking-wide">LAST NAME</label>
                <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-4">
                  <User size={18} className="text-purple-500" />
                  <input type="text" value={form.last_name} onChange={(e) => update("last_name", e.target.value)} placeholder="Sharma" className="w-full min-w-0 outline-none bg-transparent" />
                </div>
              </div>
            </div>

            <label className="text-xs font-semibold text-gray-500 tracking-wide">EMAIL ADDRESS</label>
            <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-4">
              <Mail size={18} className="text-purple-500" />
              <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="you@gmail.com" className="w-full outline-none bg-transparent" />
            </div>

            <label className="text-xs font-semibold text-gray-500 tracking-wide">MOBILE NUMBER</label>
            <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-4">
              <Smartphone size={18} className="text-purple-500" />
              <input type="tel" value={form.mobile} onChange={(e) => update("mobile", e.target.value)} placeholder="98 1234 5678" className="w-full outline-none bg-transparent" />
            </div>

            <label className="text-xs font-semibold text-gray-500 tracking-wide">YOUR WARD</label>
            <div className={`flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 ${wardProblem ? "mb-2" : "mb-4"}`}>
              <MapPin size={18} className="text-purple-500" />
              <select value={form.ward_id} onChange={(e) => update("ward_id", e.target.value)} disabled={wardStatus !== "ready"} className="w-full outline-none bg-transparent disabled:text-gray-400">
                {wardStatus !== "ready" && <option value="">{wardStatus === "loading" ? "Loading wards..." : "No wards to choose from"}</option>}
                {wards.map((ward) => (
                  <option key={ward.id} value={ward.id}>
                    {ward.name}
                  </option>
                ))}
              </select>
            </div>
            {wardStatus === "error" && !offline && (
              <p className="text-sm text-red-500 mb-4">
                The ward list could not be loaded.{" "}
                <button type="button" onClick={loadWards} className="text-purple-600 font-semibold hover:underline">
                  Try again
                </button>
                .
              </p>
            )}
            {wardStatus === "empty" && (
              <p className="text-sm text-red-500 mb-4">
                No wards exist yet. Load the starting data with <span className="font-mono">npm run db:setup</span>.
              </p>
            )}

            <label className="text-xs font-semibold text-gray-500 tracking-wide">PASSWORD</label>
            <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-4">
              <Lock size={18} className="text-purple-500" />
              <input type={showPassword ? "text" : "password"} value={form.password} onChange={(e) => update("password", e.target.value)} placeholder="At least 8 characters" className="w-full outline-none bg-transparent" />
              <button type="button" onClick={() => setShowPassword((prev) => !prev)} aria-label={showPassword ? "Hide password" : "Show password"}>
                {showPassword ? <EyeOff size={18} className="text-gray-400" /> : <Eye size={18} className="text-gray-400" />}
              </button>
            </div>

            <label className="text-xs font-semibold text-gray-500 tracking-wide">CONFIRM PASSWORD</label>
            <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-6">
              <Lock size={18} className="text-purple-500" />
              <input type={showPassword ? "text" : "password"} value={form.confirm} onChange={(e) => update("confirm", e.target.value)} placeholder="Repeat your password" className="w-full outline-none bg-transparent" />
            </div>

            {offline && <ApiOffline onRetry={retryConnection} retrying={checking} />}
            {error && <p className="text-sm text-red-500 mb-4">{error}</p>}

            <button type="submit" disabled={submitting || offline} className="w-full bg-purple-500 text-white p-3 rounded-lg font-semibold hover:opacity-90 transition disabled:opacity-60">
              Create Account →
            </button>
          </form>

          <p className="text-center text-gray-600 relative -top-25">
            Already have an account?{" "}
            <Link to="/login" className="text-purple-600 font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Signup;
