import { useEffect, useRef, useState } from "react";
import { Images, Trash2, Upload, X } from "lucide-react";
import { CATEGORIES } from "../components/FilterBar";

const SEASONS = ["all", "summer", "monsoon", "winter"];
const FORMALITIES = ["casual", "smart", "formal", "festive"];

function nameFromFilename(filename) {
  const base = filename.replace(/\.[^/.]+$/, "");
  const cleaned = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "Wardrobe Item";
  return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function BulkUpload({ onSubmit, onClose }) {
  const fileInputRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [defaultCategory, setDefaultCategory] = useState("top");
  const [defaultColour, setDefaultColour] = useState("");
  const [defaultSeason, setDefaultSeason] = useState("all");
  const [defaultFormality, setDefaultFormality] = useState("casual");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      rows.forEach((row) => {
        if (row.previewUrl) URL.revokeObjectURL(row.previewUrl);
      });
    };
  }, []);

  const addFiles = (fileList) => {
    const files = Array.from(fileList || []).filter(
      (f) =>
        f.type.startsWith("image/") ||
        /\.(avif|jpe?g|png|webp|gif)$/i.test(f.name)
    );
    if (files.length === 0) return;

    const newRows = files.map((file) => ({
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      name: nameFromFilename(file.name),
      category: defaultCategory,
      colour: defaultColour,
      pattern: "",
      season: defaultSeason,
      formality: defaultFormality,
    }));

    setRows((prev) => [...prev, ...newRows]);
    setError("");
  };

  const updateRow = (id, field, value) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const removeRow = (id) => {
    setRows((prev) => {
      const target = prev.find((r) => r.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((r) => r.id !== id);
    });
  };

  const applyDefaultsToAll = () => {
    setRows((prev) =>
      prev.map((row) => ({
        ...row,
        category: defaultCategory,
        colour: defaultColour || row.colour,
        season: defaultSeason,
        formality: defaultFormality,
      }))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rows.length === 0) {
      setError("Please select at least one photo.");
      return;
    }

    for (let i = 0; i < rows.length; i += 1) {
      if (!rows[i].name.trim()) {
        setError(`Item #${i + 1}: Name is required.`);
        return;
      }
      if (!rows[i].colour.trim()) {
        setError(`Item #${i + 1} (${rows[i].name}): Colour is required.`);
        return;
      }
    }

    const metadata = rows.map((r) => ({
      name: r.name.trim(),
      category: r.category,
      colour: r.colour.trim(),
      pattern: r.pattern.trim() || null,
      season: r.season,
      formality: r.formality,
    }));
    const files = rows.map((r) => r.file);

    setSubmitting(true);
    setError("");
    try {
      await onSubmit(metadata, files);
    } catch (err) {
      setError(err.message || "Bulk upload failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2>Bulk Add Wardrobe Items</h2>
            <p className="modal-subtitle">
              Select multiple photos at once, fill in colours &amp; categories, and save together.
            </p>
          </div>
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

          <div
            className="bulk-dropzone"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                fileInputRef.current?.click();
              }
            }}
          >
            <Upload size={22} color="#6f6a63" />
            <div>
              <strong>Click or drag &amp; drop multiple photos</strong>
              <span>JPG, PNG, WebP, or AVIF · {rows.length} selected</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          <div className="bulk-defaults-bar">
            <span className="bulk-defaults-label">Defaults:</span>
            <select
              className="input-control input-compact"
              value={defaultCategory}
              onChange={(e) => setDefaultCategory(e.target.value)}
              aria-label="Default category"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              className="input-control input-compact"
              placeholder="Default colour"
              value={defaultColour}
              onChange={(e) => setDefaultColour(e.target.value)}
              aria-label="Default colour"
            />
            <select
              className="input-control input-compact"
              value={defaultSeason}
              onChange={(e) => setDefaultSeason(e.target.value)}
              aria-label="Default season"
            >
              {SEASONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              className="input-control input-compact"
              value={defaultFormality}
              onChange={(e) => setDefaultFormality(e.target.value)}
              aria-label="Default formality"
            >
              {FORMALITIES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            {rows.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={applyDefaultsToAll}
              >
                Apply to all
              </button>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="bulk-empty">
              <Images size={28} strokeWidth={1.4} color="#6f6a63" />
              <p>Select multiple clothing photos above to queue them here.</p>
            </div>
          ) : (
            <div className="bulk-list">
              {rows.map((row, index) => (
                <div key={row.id} className="bulk-row">
                  <img
                    src={row.previewUrl}
                    alt={row.name}
                    className="bulk-thumb"
                  />

                  <div className="bulk-row-fields">
                    <div className="bulk-row-top">
                      <span className="bulk-index">#{index + 1}</span>
                      <input
                        type="text"
                        className="input-control input-compact"
                        placeholder="Item name *"
                        value={row.name}
                        onChange={(e) => updateRow(row.id, "name", e.target.value)}
                        required
                      />
                      <input
                        type="text"
                        className="input-control input-compact"
                        placeholder="Colour *"
                        value={row.colour}
                        onChange={(e) => updateRow(row.id, "colour", e.target.value)}
                        required
                      />
                      <input
                        type="text"
                        className="input-control input-compact"
                        placeholder="Pattern (optional)"
                        value={row.pattern}
                        onChange={(e) => updateRow(row.id, "pattern", e.target.value)}
                      />
                    </div>

                    <div className="bulk-row-bottom">
                      <select
                        className="input-control input-compact"
                        value={row.category}
                        onChange={(e) =>
                          updateRow(row.id, "category", e.target.value)
                        }
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>

                      <select
                        className="input-control input-compact"
                        value={row.season}
                        onChange={(e) => updateRow(row.id, "season", e.target.value)}
                      >
                        {SEASONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      <select
                        className="input-control input-compact"
                        value={row.formality}
                        onChange={(e) =>
                          updateRow(row.id, "formality", e.target.value)
                        }
                      >
                        {FORMALITIES.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => removeRow(row.id)}
                    title="Remove photo"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || rows.length === 0}
            >
              {submitting
                ? `Uploading ${rows.length} items...`
                : `Save All (${rows.length})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
