import { useState } from "react";
import { Landmark, Mail, Smartphone, Lock, CheckCircle2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { resetPassword } from "../lib/storage";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !mobile.trim()) return setError("Enter the email and mobile number on your account.");
    if (password.length < 8) return setError("Your new password must be at least 8 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");

    setSubmitting(true);
    try {
      await resetPassword(email, mobile, password);
      setDone(true);
      setTimeout(() => navigate("/login", { replace: true }), 1500);
    } catch (err) {
      setError(err.message);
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
              <Lock size={40} strokeWidth={2} className="text-white" />
            </div>
            <h2 className="text-3xl font-bold text-white">Reset password</h2>
            <p className="text-white/80 mt-1">Confirm your details to continue.</p>
          </div>

          <form onSubmit={handleSubmit} className="bg-white rounded-4xl shadow-lg w-full p-8 -mt-16 relative z-3 -top-30">
            {done ? (
              <div className="flex flex-col items-center text-center py-4">
                <CheckCircle2 size={40} className="text-emerald-500 mb-3" />
                <p className="font-bold text-gray-900">Password updated</p>
                <p className="text-sm text-gray-500 mt-1">Taking you back to sign in...</p>
              </div>
            ) : (
              <>
                <label className="text-xs font-semibold text-gray-500 tracking-wide">EMAIL ADDRESS</label>
                <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-4">
                  <Mail size={18} className="text-purple-500" />
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" className="w-full outline-none bg-transparent" />
                </div>

                <label className="text-xs font-semibold text-gray-500 tracking-wide">REGISTERED MOBILE</label>
                <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-4">
                  <Smartphone size={18} className="text-purple-500" />
                  <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+977 98 1234 5678" className="w-full outline-none bg-transparent" />
                </div>

                <label className="text-xs font-semibold text-gray-500 tracking-wide">NEW PASSWORD</label>
                <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-4">
                  <Lock size={18} className="text-purple-500" />
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className="w-full outline-none bg-transparent" />
                </div>

                <label className="text-xs font-semibold text-gray-500 tracking-wide">CONFIRM NEW PASSWORD</label>
                <div className="flex items-center gap-2 border border-gray-200 bg-purple-50 rounded-lg p-3 mt-1 mb-6">
                  <Lock size={18} className="text-purple-500" />
                  <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat your password" className="w-full outline-none bg-transparent" />
                </div>

                {error && <p className="text-sm text-red-500 mb-4">{error}</p>}

                <button type="submit" disabled={submitting} className="w-full bg-purple-500 text-white p-3 rounded-lg font-semibold hover:opacity-90 transition disabled:opacity-60">
                  Update Password →
                </button>
              </>
            )}
          </form>

          <p className="text-center text-gray-600 relative -top-25">
            <Link to="/login" className="text-purple-600 font-semibold hover:underline">
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default ForgotPassword;
