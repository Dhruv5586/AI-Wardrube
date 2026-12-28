import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Sparkles, Upload, X } from "lucide-react";
import { analyzeItemPhoto, getImageUrl } from "../api";
import { CATEGORIES } from "../components/FilterBar";

const SEASONS = ["summer", "monsoon", "winter", "all"];
const FORMALITIES = ["casual", "smart", "formal", "festive"];

export default function ItemForm({
  initialItem,
  defaultCategory = "top",
  prefillData = null,
  onSubmit,
  onClose,
}) {
  const isEditing = Boolean(initialItem);
  const fileInputRef = useRef(null);
  const analyzeRequestRef = useRef(0);

  const [category, setCategory] = useState(
    initialItem?.category || prefillData?.category || defaultCategory || "top"
  );
  const [name, setName] = useState(initialItem?.name || prefillData?.name || "");
  const [colour, setColour] = useState(
    initialItem?.colour || prefillData?.colour || ""
  );
  const [pattern, setPattern] = useState(
    initialItem?.pattern || prefillData?.pattern || ""
  );
  const [season, setSeason] = useState(
    initialItem?.season || prefillData?.season || "all"
  );
  const [formality, setFormality] = useState(
    initialItem?.formality || prefillData?.formality || "casual"
  );

  // Track fields the user has manually edited so AI auto-fill never overwrites them
  const [touched, setTouched] = useState({
    name: Boolean(initialItem?.name || prefillData?.name),
    colour: Boolean(initialItem?.colour || prefillData?.colour),
    pattern: Boolean(initialItem?.pattern || prefillData?.pattern),
    season: Boolean(initialItem || prefillData),
    formality: Boolean(initialItem || prefillData),
  });

  const [photoFile, setPhotoFile] = useState(prefillData?.file || null);
  const [previewUrl, setPreviewUrl] = useState(() => {
    if (initialItem) return getImageUrl(initialItem.image_path);
    if (prefillData?.file) return URL.createObjectURL(prefillData.file);
    return "";
  });
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState("");
  const [lastAnalysis, setLastAnalysis] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const applyTagsIfUntouched = (tags) => {
    setName((prev) => (!touched.name && !prev.trim() && tags.name ? tags.name : prev));
    setColour((prev) =>
      !touched.colour && !prev.trim() && tags.colour ? tags.colour : prev
    );
    setPattern((prev) =>
      !touched.pattern && !prev.trim() && tags.pattern ? tags.pattern : prev
    );
    setSeason((prev) => (!touched.season && tags.season ? tags.season : prev));
    setFormality((prev) =>
      !touched.formality && tags.formality ? tags.formality : prev
    );
  };

  const isCategoryMismatch = Boolean(
    lastAnalysis && lastAnalysis.detected_category !== category
  );

  const runAnalysis = async (file, selectedCategory) => {
    const requestId = ++analyzeRequestRef.current;
    setAnalyzing(true);
    setAiError("");
    setLastAnalysis(null);

    try {
      const tags = await analyzeItemPhoto(file, selectedCategory);
      if (analyzeRequestRef.current !== requestId) return;

      setLastAnalysis(tags);
      if (tags.category_match && tags.detected_category === selectedCategory) {
        applyTagsIfUntouched(tags);
      }
    } catch (err) {
      if (analyzeRequestRef.current !== requestId) return;
      setAiError(err.message || "AI tagging failed. You can fill the fields manually.");
    } finally {
      if (analyzeRequestRef.current === requestId) {
        setAnalyzing(false);
      }
    }
  };

  const handleCategoryChange = (newCategory) => {
    setCategory(newCategory);
    if (lastAnalysis && lastAnalysis.detected_category === newCategory) {
      applyTagsIfUntouched(lastAnalysis);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setPhotoFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError("");
    runAnalysis(file, category);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (analyzing || isCategoryMismatch) return;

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
          <button
            type="button"
            className="close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          {error && <div className="error-banner">{error}</div>}
          {aiError && (
            <div className="error-banner" role="alert">
              <strong>AI Tagging Error:</strong> {aiError}
            </div>
          )}

          {isCategoryMismatch && (
            <div className="mismatch-banner" role="alert">
              <div className="mismatch-message">
                <AlertTriangle size={18} />
                <span>
                  {lastAnalysis.detected_category === "not_wardrobe_item"
                    ? `You selected ${category}, but this does not look like a wardrobe item.`
                    : `You selected ${category}, but this looks like ${lastAnalysis.detected_category}.`}
                </span>
              </div>
              <div className="mismatch-actions">
                {lastAnalysis.detected_category !== "not_wardrobe_item" && (
                  <button
                    type="button"
                    className="btn btn-primary btn-compact"
                    onClick={() => handleCategoryChange(lastAnalysis.detected_category)}
                  >
                    Switch to {lastAnalysis.detected_category}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-compact"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Change photo
                </button>
              </div>
            </div>
          )}

          {/* Step 1: Category selected first */}
          <div className="field" style={{ marginBottom: "1rem" }}>
            <label htmlFor="item-category">1. Category *</label>
            <select
              id="item-category"
              className="input-control"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Step 2: Photo upload + auto-filled tags */}
          <div className="form-layout">
            <div>
              <div className="field" style={{ marginBottom: "0.35rem" }}>
                <label>2. Photo *</label>
              </div>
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
                      {analyzing
                        ? "Analyzing..."
                        : isEditing
                        ? "Click to replace photo"
                        : "Click to change photo"}
                    </div>
                  </>
                ) : (
                  <>
                    <Upload size={24} color="#6f6a63" />
                    <p
                      style={{
                        fontSize: "0.85rem",
                        margin: "0.6rem 0 0.2rem",
                        fontWeight: 500,
                      }}
                    >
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

              {analyzing && (
                <div className="ai-status-pill">
                  <Sparkles size={14} />
                  Analyzing...
                </div>
              )}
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
                  onChange={(e) => {
                    setTouched((t) => ({ ...t, name: true }));
                    setName(e.target.value);
                  }}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="item-colour">Colour *</label>
                  <input
                    id="item-colour"
                    className="input-control"
                    type="text"
                    placeholder="e.g. Ivory"
                    value={colour}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, colour: true }));
                      setColour(e.target.value);
                    }}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="item-pattern">Pattern (optional)</label>
                  <input
                    id="item-pattern"
                    className="input-control"
                    type="text"
                    placeholder="e.g. Solid, Striped"
                    value={pattern}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, pattern: true }));
                      setPattern(e.target.value);
                    }}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="item-season">Season</label>
                  <select
                    id="item-season"
                    className="input-control"
                    value={season}
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, season: true }));
                      setSeason(e.target.value);
                    }}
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
                    onChange={(e) => {
                      setTouched((t) => ({ ...t, formality: true }));
                      setFormality(e.target.value);
                    }}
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
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || analyzing || isCategoryMismatch}
            >
              {analyzing
                ? "Analyzing..."
                : submitting
                ? "Saving..."
                : isEditing
                ? "Save Changes"
                : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
