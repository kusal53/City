import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Camera, Mail, Lock, BadgeCheck, Trash2, ChevronRight, Pencil, User, Smartphone, MapPin } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Modal from "../components/Modal";
import { getUser, fullName, initials, updateUser, deleteAccount, readImageFile, getWards, nameProblem, mobileProblem } from "../lib/storage";

function Profile() {
  const navigate = useNavigate();
  const stored = getUser();
  const [form, setForm] = useState({ first_name: stored.first_name, last_name: stored.last_name, mobile: stored.mobile, area: stored.area, ward_id: stored.ward_id, bio: stored.bio, avatar_url: stored.avatar_url });
  const [wards, setWards] = useState([]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const photoInput = useRef(null);

  useEffect(() => {
    if (stored.role === "authority") return;
    getWards()
      .then(setWards)
      .catch((err) => setError(err.message));
  }, [stored.role]);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSaved(false);
  }

  async function handleSave() {
    setError("");
    if (!form.first_name.trim() || !form.last_name.trim()) return setError("Your first and last name cannot be empty.");

    const problem = nameProblem(form.first_name, form.last_name) || mobileProblem(form.mobile);
    if (problem) return setError(problem);

    setSaving(true);
    try {
      await updateUser({ ...form, ward_id: Number(form.ward_id) });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePhoto(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      update("avatar_url", await readImageFile(file, 300));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete() {
    try {
      await deleteAccount();
      navigate("/login", { replace: true });
    } catch (err) {
      setConfirmDelete(false);
      setError(err.message);
    }
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Component attached */}
      <Sidebar />

      {/* Main content */}
      <div className="flex-1 min-w-0 p-6 md:p-10 pb-24 md:pb-10">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-10">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate(-1)} aria-label="Go back" className="text-gray-700">
              <ArrowLeft size={20} />
            </button>
            <h1 className="text-2xl font-bold">Edit Profile</h1>
          </div>
          <button onClick={handleSave} disabled={saving} className="bg-purple-100 text-purple-700 font-semibold px-5 py-2 rounded-full hover:bg-purple-200 disabled:opacity-60">
            {saved ? "Saved" : "Save"}
          </button>
        </div>

        {/* Profile photo */}
        <div className="flex flex-col items-center mb-10">
          <div className="relative">
            <div className="w-28 h-28 bg-purple-100 rounded-3xl flex items-center justify-center overflow-hidden">
              {form.avatar_url ? <img src={form.avatar_url} alt={fullName(form)} className="w-full h-full object-cover" /> : <span className="text-purple-700 font-bold text-3xl">{initials(`${form.first_name} ${form.last_name}`)}</span>}
            </div>
            <input ref={photoInput} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
            <button onClick={() => photoInput.current.click()} aria-label="Change profile photo" className="absolute bottom-0 right-0 bg-purple-700 p-2 rounded-xl">
              <Camera size={18} className="text-white" />
            </button>
          </div>
          <button onClick={() => photoInput.current.click()} className="text-purple-700 font-medium mt-3">
            Change profile photo
          </button>
          {form.avatar_url && (
            <button onClick={() => update("avatar_url", null)} className="text-gray-400 text-sm mt-1 hover:text-red-500">
              Remove photo
            </button>
          )}
        </div>

        {/* First name / Last name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
          <div>
            <label className="font-semibold text-gray-800">First Name</label>
            <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 mt-2">
              <User size={18} className="text-violet-600" />
              <input type="text" value={form.first_name} onChange={(e) => update("first_name", e.target.value)} className="flex-1 min-w-0 outline-none" />
              <Pencil size={18} className="text-gray-400" />
            </div>
          </div>

          <div>
            <label className="font-semibold text-gray-800">Last Name</label>
            <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 mt-2">
              <User size={18} className="text-violet-600" />
              <input type="text" value={form.last_name} onChange={(e) => update("last_name", e.target.value)} className="flex-1 min-w-0 outline-none" />
              <Pencil size={18} className="text-gray-400" />
            </div>
          </div>
        </div>

        {/* Email / Mobile */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
          <div>
            <div className="flex items-center justify-between">
              <label className="font-semibold text-gray-800">Email Address</label>
              <span className="flex items-center gap-1 text-gray-400 text-xs font-semibold">
                <Lock size={14} /> READ-ONLY
              </span>
            </div>
            <div className="flex items-center gap-3 bg-gray-100 rounded-xl px-4 py-3 mt-2">
              <Mail size={18} className="text-gray-400" />
              <input type="email" value={stored.email} disabled className="flex-1 min-w-0 outline-none bg-transparent text-purple-700" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="font-semibold text-gray-800">Mobile Number</label>
              <span className="flex items-center gap-1 text-emerald-600 text-xs font-semibold">
                <BadgeCheck size={14} /> VERIFIED
              </span>
            </div>
            <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 mt-2">
              <Smartphone size={18} className="text-gray-400" />
              <input type="tel" value={form.mobile} onChange={(e) => update("mobile", e.target.value)} className="flex-1 min-w-0 outline-none" />
              <Pencil size={18} className="text-gray-400" />
            </div>
          </div>
        </div>

        {/* Area / Ward */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
          <div>
            <label className="font-semibold text-gray-800">Area</label>
            <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 mt-2">
              <MapPin size={18} className="text-violet-600" />
              <input type="text" value={form.area} onChange={(e) => update("area", e.target.value)} placeholder="Koteshwor" className="flex-1 min-w-0 outline-none" />
              <Pencil size={18} className="text-gray-400" />
            </div>
          </div>

          <div>
            <label className="font-semibold text-gray-800">{stored.role === "authority" ? "Assigned ward" : "Ward"}</label>
            {stored.role === "authority" ? (
              <div className="border border-gray-200 rounded-xl px-4 py-3 mt-2">
                <p className="text-gray-800">{stored.ward}</p>
                <p className="text-xs text-gray-400 mt-1">Assigned during account setup; contact your system administrator to change it.</p>
              </div>
            ) : (
              <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 mt-2">
                <MapPin size={18} className="text-violet-600" />
                <select value={form.ward_id} onChange={(e) => update("ward_id", e.target.value)} className="flex-1 min-w-0 outline-none bg-transparent">
                  {wards.length === 0 && <option value={form.ward_id}>Loading wards...</option>}
                  {wards.map((ward) => (
                    <option key={ward.id} value={ward.id}>{ward.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Bio */}
        <div className="mb-4">
          <label className="font-semibold text-gray-800">Bio</label>
          <textarea value={form.bio} onChange={(e) => update("bio", e.target.value)} maxLength={200} rows={4} placeholder="Tell your ward a little about yourself..." className="w-full bg-gray-100 rounded-xl px-4 py-3 mt-2 outline-none resize-none" />
          <p className="text-right text-gray-400 text-sm mt-1">{form.bio.length}/200</p>
        </div>

        {error && <p className="text-sm text-red-500 mb-4">{error}</p>}

        {/* Delete account */}
        <button onClick={() => setConfirmDelete(true)} className="w-full flex items-center gap-4 bg-red-50 rounded-2xl px-6 py-5 text-left hover:bg-red-100">
          <div className="bg-red-100 p-3 rounded-xl">
            <Trash2 size={20} className="text-red-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-red-600 font-bold">Delete account</h3>
            <p className="text-red-400 text-sm">Permanent. All reports & data removed.</p>
          </div>
          <ChevronRight size={20} className="text-red-400" />
        </button>
      </div>

      {confirmDelete && (
        <Modal title="Delete your account?" onClose={() => setConfirmDelete(false)}>
          <p className="text-sm text-gray-500 mb-6">Your profile, reports, comments and notifications will be permanently removed. This cannot be undone.</p>
          <div className="flex gap-3">
            <button onClick={() => setConfirmDelete(false)} className="flex-1 border border-gray-200 rounded-xl py-3 font-semibold text-gray-600 hover:bg-gray-50">
              Cancel
            </button>
            <button onClick={handleDelete} className="flex-1 bg-red-500 text-white rounded-xl py-3 font-semibold hover:bg-red-600">
              Delete account
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default Profile;
