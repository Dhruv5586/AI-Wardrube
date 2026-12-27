import { useEffect, useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { getImageUrl } from "../api";
import { CATEGORIES } from "../components/FilterBar";

const SEASONS = ["summer", "monsoon", "winter", "all"];
const FORMALITIES = ["casual", "smart", "formal", "festive"];

export default function ItemForm({ initialItem, onSubmit, onClose }) {
  const isEditing = Boolean(initialItem);
  const fileInputRef = useRef(null);

  const [name, setName] = useState(initialItem?.name || "");
  const [category, setCategory] = useState(initialItem?.category || "top");
  const [colour, setColour] = useState(initialItem?.colour || "");
  const [pattern, setPattern] = useState(initialItem?.pattern || "");
  const [season, setSeason] = useState(initialItem?.season || "all");
  const [formality, setFormality] = useState(initialItem?.formality || "casual");
  const [photoFile, setPhotoFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(
    initialItem ? getImageUrl(initialItem.image_path) : ""
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setPhotoFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter an item name.");
      return;
    }
    if (!colour.trim()) {
      setError("Please enter the primary colour.");
      return;
    }
    if (!isEditing && !photoFile) {
      setError("Please upload a photo of the item.");
      return;
    }

    const formData = new FormData();
    formData.append("name", name.trim());
    formData.append("category", category);
    formData.append("colour", colour.trim());
    formData.append("pattern", pattern.trim());
    formData.append("season", season);
    formData.append("formality", formality);
    if (photoFile) {
      formData.append("photo", photoFile);
    }

    setSubmitting(true);
    setError("");
    try {
      await onSubmit(formData, initialItem?.id);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{isEditing ? "Edit Wardrobe Item" : "Add Wardrobe Item"}</h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          {error && <div className="error-banner">{error}</div>}

          <div className="form-layout">
            <div
              className="photo-dropzone"
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  fileInputRef.current?.click();
                }
              }}
            >
              {previewUrl ? (
                <>
                  <img src={previewUrl} alt="Preview" />
                  <div className="photo-overlay">
                    {isEditing ? "Click to replace photo" : "Click to change photo"}
                  </div>
                </>
              ) : (
                <>
                  <Upload size={24} color="#6f6a63" />
                  <p style={{ fontSize: "0.85rem", margin: "0.6rem 0 0.2rem", fontWeight: 500 }}>
                    Upload photo
                  </p>
                  <span style={{ fontSize: "0.75rem", color: "#6f6a63" }}>
                    JPG, PNG, WebP, or AVIF
                  </span>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleFileChange}
              />
            </div>

            <div className="form-fields">
              <div className="field">
                <label htmlFor="item-name">Name *</label>
                <input
                  id="item-name"
                  className="input-control"
                  type="text"
                  placeholder="e.g. Ivory Linen Shirt"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="item-category">Category *</label>
                  <select
                    id="item-category"
                    className="input-control"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="item-colour">Colour *</label>
                  <input
                    id="item-colour"
                    className="input-control"
                    type="text"
                    placeholder="e.g. Ivory"
                    value={colour}
                    onChange={(e) => setColour(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="item-pattern">Pattern (optional)</label>
                <input
                  id="item-pattern"
                  className="input-control"
                  type="text"
                  placeholder="e.g. Solid, Striped, Floral"
                  value={pattern}
                  onChange={(e) => setPattern(e.target.value)}
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="item-season">Season</label>
                  <select
                    id="item-season"
                    className="input-control"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                  >
                    {SEASONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="item-formality">Formality</label>
                  <select
                    id="item-formality"
                    className="input-control"
                    value={formality}
                    onChange={(e) => setFormality(e.target.value)}
                  >
                    {FORMALITIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : isEditing ? "Save Changes" : "Add to Closet"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
