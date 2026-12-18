import { Construction, Droplets, Zap, Trash2, Lightbulb, MoreHorizontal } from "lucide-react";

const API = "/api";

export const CATEGORIES = [
  { key: "road", label: "Road", icon: Construction },
  { key: "water", label: "Water", icon: Droplets },
  { key: "power", label: "Power", icon: Zap },
  { key: "waste", label: "Waste", icon: Trash2 },
  { key: "lighting", label: "Lighting", icon: Lightbulb },
  { key: "others", label: "Others", icon: MoreHorizontal },
];

export const STATUSES = [
  { key: "pending", label: "Pending" },
  { key: "in_progress", label: "In Progress" },
  { key: "resolved", label: "Resolved" },
];

export function categoryOf(key) {
  return CATEGORIES.find((c) => c.key === key) || CATEGORIES[CATEGORIES.length - 1];
}

export function statusLabel(key) {
  const status = STATUSES.find((s) => s.key === key);
  return status ? status.label : key;
}

// An account has to be reachable, so sign-ups are limited to mailboxes at well-known
// providers. This is what stops throwaway addresses like 123@123.com. Ward officers and
// staff sign up on their institutional domain instead, which the suffixes below cover.
// The API enforces the same rule; keep both lists in step with api/lib/http.php.
const EMAIL_PROVIDERS = [
  "gmail.com", "googlemail.com",
  "outlook.com", "outlook.in", "hotmail.com", "hotmail.co.uk", "live.com", "msn.com",
  "yahoo.com", "yahoo.co.in", "yahoo.co.uk", "ymail.com", "rocketmail.com",
  "icloud.com", "me.com", "mac.com",
  "proton.me", "protonmail.com", "pm.me",
  "aol.com", "gmx.com", "gmx.net", "mail.com", "zoho.com", "yandex.com",
  "tuta.com", "tutanota.com", "fastmail.com", "hey.com",
];

const EMAIL_DOMAIN_SUFFIXES = [".gov.np", ".edu.np", ".ac.np"];

// Returns the reason the address cannot be used to sign up, or "" when it is fine.
export function emailProblem(email) {
  const value = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(value)) return "Enter a valid email address.";

  const domain = value.slice(value.lastIndexOf("@") + 1);
  if (EMAIL_PROVIDERS.includes(domain)) return "";
  if (EMAIL_DOMAIN_SUFFIXES.some((suffix) => domain.endsWith(suffix))) return "";

  return "Use an email address from a well-known provider, such as Gmail, Outlook, Yahoo or iCloud.";
}

// A person's name is letters, not digits. The API enforces the same rule; keep this
// in step with has_digit() in api/lib/http.php.
export function nameProblem(firstName, lastName) {
  if (/\d/.test(`${firstName}${lastName}`)) return "Your name cannot contain numbers.";
  return "";
}

// Mobile numbers are kept as typed, so spaces and dashes are fine, but the number
// itself has to be exactly ten digits. Matches valid_mobile() in api/lib/http.php.
export function mobileProblem(mobile) {
  if (String(mobile).replace(/\D/g, "").length !== 10) return "Enter a mobile number with exactly 10 digits.";
  return "";
}

export function initials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function timeAgo(dateStr) {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/* ---------------- api ---------------- */

// True once a request has failed to reach the API at all, as opposed to being
// answered with an error. The sign-in and sign-up screens read it so an API that is
// not running reads as exactly that, rather than as a rejected password.
let offline = false;

export function isApiOffline() {
  return offline;
}

function setOffline(next) {
  if (offline === next) return;
  offline = next;
  changed();
}

function unreachable() {
  setOffline(true);
  const error = new Error("The server could not be reached. Check that the PHP API is running.");
  error.offline = true;
  return error;
}

// Cheap probe so the auth screens can warn before a form is filled in. Any answer
// at all means the API is up, including one that refuses the request.
export async function pingApi() {
  try {
    await request("/wards");
    return true;
  } catch (error) {
    return !error.offline;
  }
}

async function request(path, { method = "GET", body } = {}) {
  let response;

  try {
    response = await fetch(API + path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw unreachable();
  }

  // In development the Vite proxy sits in front of PHP, so a dead API arrives as a
  // 502 from Vite rather than as a failed fetch. A real deployment behind Apache or
  // nginx answers the same way. Either is the API being down, not a rejected request.
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    throw unreachable();
  }

  setOffline(false);

  const data = await response.json().catch(() => null);

  if (!response.ok) throw new Error(data?.message || "Something went wrong. Please try again.");
  return data;
}

function query(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "all") search.set(key, value);
  });
  const string = search.toString();
  return string ? `?${string}` : "";
}

function changed() {
  window.dispatchEvent(new Event("ck-change"));
}

/* ---------------- session ---------------- */

const defaultSettings = {
  push_notifications: true,
  email_updates: true,
  sms_alerts: false,
};

let currentUser = null;
let currentSettings = { ...defaultSettings };
let pendingEmail = null;

function setSession(user, settings) {
  if (currentUser?.id !== user?.id) unread = 0;
  currentUser = user;
  currentSettings = { ...defaultSettings, ...(settings || {}) };
  if (user) pendingEmail = null;
  changed();
}

// The address a half-finished sign-up is waiting on, or null when there is none. The
// API is the one that remembers which account it belongs to; this is only what the
// confirmation screen puts on the page.
export function getPendingEmail() {
  return pendingEmail;
}

function setPendingEmail(email) {
  pendingEmail = email || null;
  changed();
}

export function getUser() {
  return currentUser;
}

export function getSettings() {
  return currentSettings;
}

export function fullName(user) {
  return user ? `${user.first_name} ${user.last_name}`.trim() : "";
}

export async function loadSession() {
  const data = await request("/auth/me");
  pendingEmail = data.pending_email || null;
  setSession(data.user, data.settings);
  return currentUser;
}

export async function signIn(email, password, remember) {
  const data = await request("/auth/login", { method: "POST", body: { email: email.trim(), password, remember } });

  // An account whose address was never confirmed goes back to the code screen instead
  // of signing in. The API has already sent a fresh code by the time this returns.
  if (data.verification_required) {
    setPendingEmail(data.email);
    return data;
  }

  if (data.two_factor_required) return data;
  setSession(data.user, data.settings);
  return data;
}

export async function verifyPin(pin, remember) {
  const data = await request("/auth/verify-pin", { method: "POST", body: { pin, remember } });
  setSession(data.user, data.settings);
  return data.user;
}

// Signing up does not sign anyone in. The API mails a code to the address and the
// account stays inactive until verifyEmail() sends that code back.
export async function signUp({ first_name, last_name, email, password, mobile, ward_id }) {
  const data = await request("/auth/signup", {
    method: "POST",
    body: { first_name, last_name, email, password, mobile, ward_id },
  });
  setPendingEmail(data.email);
  return data;
}

// Confirming the address is what activates the account, so this is also the moment
// the new member is signed in.
export async function verifyEmail(code) {
  const data = await request("/auth/verify-email", { method: "POST", body: { code } });
  setSession(data.user, data.settings);
  return data.user;
}

export async function resendCode() {
  return await request("/auth/resend-code", { method: "POST" });
}

export async function signOut() {
  await request("/auth/logout", { method: "POST" });
  pendingEmail = null;
  setSession(null, null);
}

export async function resetPassword(email, mobile, password) {
  await request("/auth/forgot-password", { method: "POST", body: { email, mobile, password } });
}

export async function changePassword(currentPassword, nextPassword) {
  const data = await request("/auth/change-password", {
    method: "POST",
    body: { current_password: currentPassword, new_password: nextPassword },
  });
  setSession(data.user, currentSettings);
  return data.user;
}

export async function setTwoFactorPin(pin) {
  const data = await request("/auth/two-factor", { method: "POST", body: { pin } });
  setSession(data.user, currentSettings);
  return data.user;
}

export async function updateUser(changes) {
  const data = await request("/profile", { method: "PUT", body: changes });
  setSession(data.user, currentSettings);
  return data.user;
}

export async function deleteAccount() {
  await request("/profile", { method: "DELETE" });
  setSession(null, null);
}

/* ---------------- wards ---------------- */

let wardCache = null;

export async function getWards() {
  if (!wardCache) wardCache = (await request("/wards")).wards;
  return wardCache;
}

/* ---------------- reports ---------------- */

export async function getReports(params = {}) {
  return (await getReportsPage(params)).reports;
}

export async function getReportsPage(params = {}) {
  const { scope = "ward", status, category, q, limit } = params;
  const { offset } = params;
  return await request(`/reports${query({ scope, status, category, q, limit, offset })}`);
}

export async function getReport(id) {
  return (await request(`/reports/${id}`)).report;
}

export async function getReportStats() {
  return await request("/reports/stats");
}

export async function getAuthorityStats() {
  return await request("/reports/authority-stats");
}

export async function getReportHistory(id) {
  return (await request(`/reports/${id}/history`)).history;
}

export async function addReport({ category, title, description, location, photos }) {
  const data = await request("/reports", {
    method: "POST",
    body: { category, title, description, location, photos },
  });
  changed();
  return data.report;
}

export async function toggleReportUpvote(id) {
  return await request(`/reports/${id}/upvote`, { method: "POST" });
}

// Ward officers only. The API checks the role and the ward again, so this is the
// convenience, not the rule.
export async function updateReportStatus(id, status, resolutionSummary = "") {
  const data = await request(`/reports/${id}/status`, {
    method: "POST",
    body: { status, resolution_summary: resolutionSummary },
  });
  changed();
  return data.report;
}

// Only available to ward officers. The API also checks the officer role and
// report ward before removing the report and its related data.
export async function deleteReport(id) {
  const data = await request(`/reports/${id}`, { method: "DELETE" });
  changed();
  return data;
}

/* ---------------- comments ---------------- */

export async function getComments(reportId) {
  return (await request(`/reports/${reportId}/comments`)).comments;
}

export async function addComment(reportId, body, { parentId = null } = {}) {
  const data = await request(`/reports/${reportId}/comments`, {
    method: "POST",
    body: { body, parent_comment_id: parentId },
  });
  changed();
  return data.comments;
}

export async function toggleCommentUpvote(id) {
  return (await request(`/comments/${id}/upvote`, { method: "POST" })).comments;
}

/* ---------------- notifications ---------------- */

// The badge in the sidebar reads this. It is kept here rather than in the sidebar so
// every screen shows the same number, and so one poll keeps all of them right.
let unread = 0;

export function getUnread() {
  return unread;
}

function setUnread(count) {
  if (unread === count) return;
  unread = count;
  changed();
}

export async function getNotifications() {
  const data = await request("/notifications");
  setUnread(data.unread);
  return data;
}

// New notification rows arrive in short polling intervals. The first request
// establishes the caller's cursor, then later requests return only newer rows.
export async function getNotificationUpdates(after = null) {
  const data = await request(`/notifications/updates${query({ after })}`);
  setUnread(data.unread);
  return data;
}

// Legacy lightweight badge refresh for screens that do not consume live deltas.
export async function refreshUnread() {
  if (!currentUser) return 0;

  try {
    const data = await request("/notifications/unread");
    setUnread(data.unread);
  } catch {
    // Left as it was until the next poll.
  }

  return unread;
}

export async function markNotificationsRead() {
  const data = await request("/notifications/read", { method: "POST" });
  setUnread(data.unread);
  return data;
}

export async function markNotificationRead(id) {
  const data = await request(`/notifications/${id}/read`, { method: "POST" });
  setUnread(data.unread);
  return data.unread;
}

export async function deleteNotification(id) {
  const data = await request(`/notifications/${id}`, { method: "DELETE" });
  setUnread(data.unread);
  return data;
}

export async function clearNotifications() {
  const data = await request("/notifications", { method: "DELETE" });
  setUnread(data.unread);
  return data;
}

/* ---------------- settings ---------------- */

export async function saveSettings(changes) {
  const data = await request("/settings", { method: "PUT", body: changes });
  setSession(currentUser, data.settings);
  return currentSettings;
}

/* ---------------- images ---------------- */

export function readImageFile(file, max = 900) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Only image files can be attached."));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("That file could not be read."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("That image could not be opened."));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
