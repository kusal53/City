import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { X, MapPin, Camera, Image as ImageIcon } from "lucide-react";
import Sidebar from "../components/Sidebar";
import { getUser, addReport, readImageFile, CATEGORIES } from "../lib/storage";

const MAX_PHOTOS = 4;

function NewReport() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = getUser();

  const requested = searchParams.get("category");
  const [selectedCategory, setSelectedCategory] = useState(CATEGORIES.some((c) => c.key === requested) ? requested : "road");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState([]);
  const [location, setLocation] = useState([user.area, user.ward].filter(Boolean).join(", ") || user.ward);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const cameraInput = useRef(null);
  const galleryInput = useRef(null);

  const step = title.trim() && location.trim() ? 3 : title.trim() ? 2 : 1;

  // Clear a validation message as soon as the reporter starts fixing it.
  function edit(setter) {
    return (e) => {
      setter(e.target.value);
      setError("");
    };
  }

  async function handleFiles(e) {
    const files = [...e.target.files];
    e.target.value = "";
    if (files.length === 0) return;
    setError("");
    try {
      const added = [];
      for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
        added.push(await readImageFile(file));
      }
      setPhotos((prev) => [...prev, ...added]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSubmit() {
    setError("");
    if (!title.trim()) return setError("Give your report a short title.");
    if (title.trim().length < 6) return setError("The title is too short to be useful to an officer.");
    if (!description.trim()) return setError("Describe the issue so officers can act on it.");
    if (!location.trim()) return setError("Add the location of the issue.");

    setSubmitting(true);
    try {
      const report = await addReport({
        category: selectedCategory,
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        photos,
      });
      navigate(`/comment/${report.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />

      <main className="flex-1 min-w-0 flex justify-center p-6 pb-24 md:pb-6">
        <div className="w-full max-w-4xl">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate("/dashboard")} aria-label="Cancel" className="w-10 h-10 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center">
                <X size={18} />
              </button>
              <h1 className="text-2xl font-bold text-gray-900">New Report</h1>
            </div>
          </div>

          {/* Step indicator */}
          <p className="text-xs font-bold tracking-wide text-purple-700 mb-2">STEP {step} OF 3</p>
          <div className="w-full h-1.5 bg-gray-200 rounded-full mb-8">
            <div className="h-1.5 bg-purple-700 rounded-full transition-all" style={{ width: `${(step / 3) * 100}%` }} />
          </div>

          {/* Card */}
          <div className="bg-white rounded-3xl border border-gray-100 p-8 grid grid-cols-1 md:grid-cols-2 gap-10">
            {/* Left column */}
            <div>
              <h2 className="font-bold text-gray-900 mb-4">What are you reporting?</h2>
              <div className="grid grid-cols-2 gap-4 mb-8">
                {CATEGORIES.map(({ key, label, icon: Icon }) => {
                  const isSelected = selectedCategory === key;
                  return (
                    <button key={key} onClick={() => setSelectedCategory(key)} className={`flex flex-col items-center justify-center gap-2 py-6 rounded-2xl border-2 transition-colors ${isSelected ? "border-purple-600 bg-white" : "border-gray-200 hover:border-gray-300"}`}>
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isSelected ? "bg-violet-50 text-violet-600" : "bg-gray-100 text-gray-400"}`}>
                        <Icon size={20} />
                      </div>
                      <span className="text-xs font-bold tracking-wide text-gray-800 uppercase">{label}</span>
                    </button>
                  );
                })}
              </div>

              <h2 className="font-bold text-gray-900 mb-3 flex items-center justify-between">
                Photos
                <span className="text-xs font-normal text-gray-400">
                  {photos.length} of {MAX_PHOTOS} uploaded
                </span>
              </h2>
              <div className="grid grid-cols-4 gap-3">
                {photos.map((photo, index) => (
                  <div key={index} className="relative rounded-2xl overflow-hidden aspect-square bg-gray-200">
                    <img src={photo} alt={`Report photo ${index + 1}`} className="w-full h-full object-cover" />
                    <button onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== index))} aria-label="Remove photo" className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center">
                      <X size={14} />
                    </button>
                  </div>
                ))}

                {photos.length < MAX_PHOTOS && (
                  <>
                    <input ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={handleFiles} className="hidden" />
                    <button onClick={() => cameraInput.current.click()} className="aspect-square rounded-2xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-1 text-gray-400 hover:border-gray-300">
                      <Camera size={18} />
                      <span className="text-[11px] font-medium">Camera</span>
                    </button>
                    <input ref={galleryInput} type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
                    <button onClick={() => galleryInput.current.click()} className="aspect-square rounded-2xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-1 text-gray-400 hover:border-gray-300">
                      <ImageIcon size={18} />
                      <span className="text-[11px] font-medium">Gallery</span>
                    </button>
                  </>
                )}

                {Array.from({ length: Math.max(0, MAX_PHOTOS - photos.length - 2) }).map((_, index) => (
                  <div key={`slot-${index}`} className="aspect-square rounded-2xl border-2 border-dashed border-gray-200" />
                ))}
              </div>
            </div>

            {/* Right column */}
            <div>
              <label className="text-xs font-bold tracking-wide text-purple-700 mb-1 block">TITLE</label>
              <input type="text" value={title} onChange={edit(setTitle)} maxLength={80} placeholder="Large pothole on main road" className="w-full bg-gray-100 rounded-xl px-4 py-3 mb-4 outline-none text-gray-800 placeholder:text-gray-400" />

              <label className="text-xs font-bold tracking-wide text-gray-400 mb-1 block">DESCRIPTION</label>
              <textarea value={description} onChange={edit(setDescription)} rows={4} maxLength={500} placeholder="Add more context to help officers locate and understand the issue..." className="w-full bg-gray-100 rounded-xl px-4 py-3 outline-none resize-none text-gray-800 placeholder:text-gray-400" />
              <p className="text-right text-gray-400 text-xs mt-1 mb-8">{description.length}/500</p>

              <h2 className="font-bold text-gray-900 mb-3">Location</h2>
              <div className="flex items-center gap-2 bg-gray-100 rounded-xl px-4 py-3 mb-2">
                <MapPin size={18} className="text-violet-600 shrink-0" />
                <input type="text" value={location} onChange={edit(setLocation)} maxLength={200} placeholder="Street, landmark or block" className="w-full min-w-0 bg-transparent outline-none text-gray-800 placeholder:text-gray-400" />
              </div>
              <p className="text-xs text-gray-400 mb-8">
                Write the street, landmark or block so an officer can find it. The report is filed under {user.ward}.
              </p>

              {error && <p className="text-sm text-red-500 mb-4">{error}</p>}

              <button onClick={handleSubmit} disabled={submitting} className="w-full bg-purple-700 text-white font-bold py-4 rounded-2xl hover:bg-purple-800 transition-colors disabled:opacity-60">
                {submitting ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default NewReport;
