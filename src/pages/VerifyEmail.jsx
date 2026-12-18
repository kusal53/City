import { useEffect, useRef, useState } from "react";
import { Landmark, MailCheck, CheckCircle, RefreshCw } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { getPendingEmail, verifyEmail, resendCode, signOut, pingApi, isApiOffline } from "../lib/storage";
import ApiOffline from "../components/ApiOffline";

const BOXES = 6;
const RESEND_WAIT = 60;

function VerifyEmail() {
  const [code, setCode] = useState(Array(BOXES).fill(""));
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(RESEND_WAIT);
  const [offline, setOffline] = useState(isApiOffline);
  const [checking, setChecking] = useState(false);
  const boxes = useRef([]);
  const navigate = useNavigate();

  // Read once and kept. Confirming the code clears the pending address, and this
  // screen still has a success message to show before it hands over to the dashboard.
  const [email] = useState(getPendingEmail);

  // A code went out the moment this screen opened, so the countdown starts running
  // now rather than only after the first resend.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((left) => left - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    boxes.current[0]?.focus();
  }, []);

  // Nothing is waiting to be confirmed, so there is no code to enter here.
  if (!email) return <Navigate to="/login" replace />;

  const digits = code.join("");
  const busy = status === "verifying" || status === "sending" || status === "done";

  function focusBox(index) {
    boxes.current[Math.min(Math.max(index, 0), BOXES - 1)]?.focus();
  }

  function setDigit(index, value) {
    const typed = value.replace(/\D/g, "");

    setCode((prev) => {
      const next = [...prev];
      if (typed === "") {
        next[index] = "";
        return next;
      }
      for (let i = 0; i < typed.length && index + i < BOXES; i += 1) next[index + i] = typed[i];
      return next;
    });

    if (typed !== "") focusBox(index + typed.length);
  }

  // A box holds one character, so a code pasted from the email has to be spread
  // across all six of them.
  function handlePaste(e) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, BOXES);
    if (!pasted) return;

    e.preventDefault();
    setCode(Array.from({ length: BOXES }, (_, i) => pasted[i] || ""));
    focusBox(pasted.length);
  }

  function handleKeyDown(index, e) {
    if (e.key === "Backspace" && code[index] === "") focusBox(index - 1);
    if (e.key === "ArrowLeft") focusBox(index - 1);
    if (e.key === "ArrowRight") focusBox(index + 1);
  }

  async function retryConnection() {
    setChecking(true);
    const up = await pingApi();
    setOffline(!up);
    if (up) setError("");
    setChecking(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (digits.length !== BOXES) return setError("Enter all six digits of the code.");

    setStatus("verifying");
    try {
      await verifyEmail(digits);
      setStatus("done");
      setTimeout(() => navigate("/dashboard", { replace: true }), 900);
    } catch (err) {
      setStatus("idle");
      setOffline(Boolean(err.offline));
      if (!err.offline) setError(err.message);
      // A rejected code is never worth re-sending, so the boxes start clean.
      setCode(Array(BOXES).fill(""));
      focusBox(0);
    }
  }

  async function handleResend() {
    setError("");
    setNotice("");
    setStatus("sending");

    try {
      await resendCode();
      setNotice(`A new code is on its way to ${email}.`);
      setCooldown(RESEND_WAIT);
      setCode(Array(BOXES).fill(""));
      focusBox(0);
    } catch (err) {
      setOffline(Boolean(err.offline));
      if (!err.offline) setError(err.message);
    } finally {
      setStatus("idle");
    }
  }

  // Leaving ends the half-finished sign-up on the API too, so the next person to use
  // this browser does not land back on someone else's code screen.
  async function useAnotherEmail() {
    await signOut().catch(() => {});
    navigate("/signup", { replace: true });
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
              <MailCheck size={40} strokeWidth={2} className="text-white" />
            </div>
            <h2 className="text-3xl font-bold text-white">Check your email</h2>
            <p className="text-white/80 mt-1">One code and your account is ready.</p>
          </div>

          <form onSubmit={handleSubmit} className="bg-white rounded-4xl shadow-lg w-full p-8 -mt-16 relative z-3 -top-30">
            <p className="text-sm text-gray-500">We sent a 6-digit code to</p>
            <p className="font-semibold text-gray-800 break-all mb-6">{email}</p>

            <label className="text-xs font-semibold text-gray-500 tracking-wide">VERIFICATION CODE</label>
            <div onPaste={handlePaste} className="flex justify-between gap-2 mt-2 mb-4">
              {code.map((digit, index) => (
                <input
                  key={index}
                  ref={(box) => {
                    boxes.current[index] = box;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  value={digit}
                  disabled={busy}
                  onChange={(e) => setDigit(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  onFocus={(e) => e.target.select()}
                  aria-label={`Digit ${index + 1}`}
                  className="w-12 h-14 text-center text-2xl font-semibold border border-gray-200 bg-purple-50 rounded-lg outline-none focus:border-purple-500 focus:bg-white transition disabled:opacity-60"
                />
              ))}
            </div>

            {status === "done" && (
              <p className="flex items-center gap-2 text-sm text-green-600 mb-4">
                <CheckCircle size={16} />
                Email confirmed. Taking you to your dashboard...
              </p>
            )}
            {offline && <ApiOffline onRetry={retryConnection} retrying={checking} />}
            {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
            {notice && !error && status !== "done" && <p className="text-sm text-green-600 mb-4">{notice}</p>}

            <button type="submit" disabled={busy || offline || digits.length !== BOXES} className="w-full bg-purple-500 text-white p-3 rounded-lg font-semibold hover:opacity-90 transition disabled:opacity-60">
              {status === "verifying" ? "Verifying..." : "Verify Email →"}
            </button>

            <div className="text-center text-sm text-gray-500 mt-6">
              {cooldown > 0 ? (
                <span>
                  A new code can be sent in <span className="font-semibold text-gray-700">{cooldown}s</span>
                </span>
              ) : (
                <button type="button" onClick={handleResend} disabled={busy || offline} className="inline-flex items-center gap-2 font-semibold text-purple-600 hover:underline disabled:opacity-60 disabled:no-underline">
                  <RefreshCw size={14} className={status === "sending" ? "animate-spin" : ""} />
                  {status === "sending" ? "Sending..." : "Send a new code"}
                </button>
              )}
            </div>

            <button type="button" onClick={useAnotherEmail} disabled={busy} className="w-full text-gray-500 text-sm mt-4 hover:text-purple-600 disabled:opacity-60">
              Use a different email
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 relative -top-25 px-6">
            The code expires in 10 minutes. Check your spam folder if it has not arrived.
          </p>
        </div>
      </div>
    </div>
  );
}

export default VerifyEmail;
