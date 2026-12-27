import { useEffect, useRef, useState } from "react";
import { RefreshCw, Sparkles, Trash2, Upload, X } from "lucide-react";
import { analyzeItemPhoto, createItem } from "../api";
import { CATEGORIES } from "../components/FilterBar";

const SEASONS = ["summer", "monsoon", "winter", "all"];
const FORMALITIES = ["casual", "smart", "formal", "festive"];
const MAX_PHOTOS = 20;
const MAX_429_RETRIES = 3;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function BulkUpload({ onItemsSaved, onClose }) {
  const fileInputRef = useRef(null);
  const cancelledRef = useRef(false);
  const rowsRef = useRef([]);

  const [defaultCategory, setDefaultCategory] = useState("top");
  const [rows, setRows] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [banner, setBanner] = useState("");
  const [saveAttempted, setSaveAttempted] = useState(false);

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
      rowsRef.current.forEach((row) => {
        if (row.previewUrl) URL.revokeObjectURL(row.previewUrl);
      });
    };
  }, []);

  const updateRow = (id, updater) => {
    setRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? typeof updater === "function"
            ? updater(row)
            : { ...row, ...updater }
          : row
      )
    );
  };

  const applyTagsToRow = (curr, tags) => ({
    ...curr,
    name: !curr.touched.name && !curr.name.trim() && tags.name ? tags.name : curr.name,
    colour:
      !curr.touched.colour && !curr.colour.trim() && tags.colour
        ? tags.colour
        : curr.colour,
    pattern:
      !curr.touched.pattern && !curr.pattern.trim() && tags.pattern
        ? tags.pattern
        : curr.pattern,
    season: !curr.touched.season && tags.season ? tags.season : curr.season,
    formality:
      !curr.touched.formality && tags.formality ? tags.formality : curr.formality,
  });

  const analyzeRowWithRetry = async (rowSnapshot) => {
    updateRow(rowSnapshot.id, { status: "analyzing", error: "", retryCount: 0 });

    for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt += 1) {
      if (cancelledRef.current) return;
      try {
        const tags = await analyzeItemPhoto(rowSnapshot.file, rowSnapshot.category);
        if (cancelledRef.current) return;

        updateRow(rowSnapshot.id, (curr) => {
          const matches = tags.detected_category === curr.category;
          const base = {
            ...curr,
            detectedCategory: tags.detected_category,
            categoryMatch: matches,
            analysisTags: tags,
            status: matches ? "done" : "mismatch",
            error: matches
              ? ""
              : tags.detected_category === "not_wardrobe_item"
              ? "Not a wardrobe item"
              : `Looks like ${tags.detected_category}`,
          };
          return matches ? applyTagsToRow(base, tags) : base;
        });
        return;
      } catch (err) {
        if (cancelledRef.current) return;
        const isRateLimit = err.status === 429;
        if (isRateLimit && attempt < MAX_429_RETRIES) {
          const nextAttempt = attempt + 1;
          updateRow(rowSnapshot.id, {
            status: "retrying",
            retryCount: nextAttempt,
            error: `Rate limit (429). Retrying (${nextAttempt}/${MAX_429_RETRIES})...`,
          });
          await sleep(2000 * nextAttempt);
          continue;
        }
        updateRow(rowSnapshot.id, {
          status: "failed",
          error: err.message || "AI analysis failed",
        });
        return;
      }
    }
  };

  const runSequentialAnalysis = async (targetRows) => {
    if (targetRows.length === 0) return;
    setIsAnalyzing(true);
    setProgress({ current: 0, total: targetRows.length });

    for (let i = 0; i < targetRows.length; i += 1) {
      if (cancelledRef.current) break;
      const latestRow =
        rowsRef.current.find((r) => r.id === targetRows[i].id) || targetRows[i];
      setProgress({ current: i + 1, total: targetRows.length });
      await analyzeRowWithRetry(latestRow);
    }

    if (!cancelledRef.current) {
      setIsAnalyzing(false);
    }
  };

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []).filter(
      (f) =>
        f.type.startsWith("image/") ||
        /\.(avif|jpe?g|png|webp|gif)$/i.test(f.name)
    );
    if (incoming.length === 0) return;

    const remainingSlots = MAX_PHOTOS - rows.length;
    if (remainingSlots <= 0) {
      setBanner(`Maximum ${MAX_PHOTOS} photos allowed per bulk upload.`);
      return;
    }

    const accepted = incoming.slice(0, remainingSlots);
    if (incoming.length > remainingSlots) {
      setBanner(
        `Only ${remainingSlots} more photo(s) added (max ${MAX_PHOTOS} total).`
      );
    } else {
      setBanner("");
    }

    const newRows = accepted.map((file) => ({
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      category: defaultCategory,
      detectedCategory: null,
      categoryMatch: true,
      analysisTags: null,
      name: "",
      colour: "",
      pattern: "",
      season: "all",
      formality: "casual",
      status: "pending",
      error: "",
      retryCount: 0,
      touched: {
        name: false,
        colour: false,
        pattern: false,
        season: false,
        formality: false,
      },
    }));

    setRows((prev) => [...prev, ...newRows]);
    runSequentialAnalysis(newRows);
  };

  const removeRow = (id) => {
    setRows((prev) => {
      const target = prev.find((r) => r.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((r) => r.id !== id);
    });
  };

  const handleFieldChange = (id, field, value) => {
    updateRow(id, (curr) => {
      if (field === "category") {
        const updated = { ...curr, category: value };
        if (curr.detectedCategory) {
          const matches = curr.detectedCategory === value;
          updated.categoryMatch = matches;
          updated.status = matches ? "done" : "mismatch";
          updated.error = matches
            ? ""
            : curr.detectedCategory === "not_wardrobe_item"
            ? "Not a wardrobe item"
            : `Looks like ${curr.detectedCategory}`;
          if (matches && curr.analysisTags) {
            return applyTagsToRow(updated, curr.analysisTags);
          }
        }
        return updated;
      }

      return {
        ...curr,
        [field]: value,
        touched: { ...curr.touched, [field]: true },
      };
    });
  };

  const handleRetryFailed = () => {
    const failedRows = rows.filter((r) => r.status === "failed");
    if (failedRows.length === 0 || isAnalyzing) return;
    setBanner("");
    runSequentialAnalysis(failedRows);
  };

  const isRowMissingRequired = (row) => !row.name.trim() || !row.colour.trim();
  const isRowBlocked = (row) =>
    row.status === "mismatch" || !row.categoryMatch || isRowMissingRequired(row);

  const handleSaveAll = async () => {
    if (rows.length === 0 || isAnalyzing || isSaving) return;
    setSaveAttempted(true);
    setBanner("");

    const validRows = rows.filter((r) => !isRowBlocked(r));

    if (validRows.length === 0) {
      setBanner(
        "No valid matching rows to save. Fix mismatched categories or missing Name/Colour."
      );
      return;
    }

    setIsSaving(true);
    const savedItems = [];
    const savedIds = new Set();

    for (const row of validRows) {
      const formData = new FormData();
      formData.append("name", row.name.trim());
      formData.append("category", row.category);
      formData.append("colour", row.colour.trim());
      formData.append("pattern", row.pattern.trim());
      formData.append("season", row.season);
      formData.append("formality", row.formality);
      formData.append("photo", row.file);

      try {
        const created = await createItem(formData);
        savedItems.push(created);
        savedIds.add(row.id);
        if (row.previewUrl) URL.revokeObjectURL(row.previewUrl);
      } catch (err) {
        updateRow(row.id, {
          status: "failed",
          error: err.message || "Failed to save item",
        });
      }
    }

    setIsSaving(false);

    if (savedItems.length > 0) {
      onItemsSaved(savedItems);
    }

    const remainingRows = rowsRef.current.filter((r) => !savedIds.has(r.id));
    setRows(remainingRows);

    if (remainingRows.length === 0) {
      onClose();
    } else {
      setBanner(
        `Saved ${savedItems.length} item(s). ${remainingRows.length} row(s) kept on screen (category mismatch, missing required fields, or failed).`
      );
    }
  };

  const failedCount = rows.filter((r) => r.status === "failed").length;
  const savableCount = rows.filter((r) => !isRowBlocked(r)).length;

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
              Choose a default category, select up to {MAX_PHOTOS} photos, review AI tags, and click Save all.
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

        <div className="modal-body">
          {banner && <div className="error-banner">{banner}</div>}

          {/* Step 1: Default category + Step 2: Select up to 20 photos */}
          <div className="bulk-controls-row">
            <div className="field" style={{ minWidth: "180px" }}>
              <label htmlFor="bulk-default-category">1. Default Category</label>
              <select
                id="bulk-default-category"
                className="input-control"
                value={defaultCategory}
                onChange={(e) => setDefaultCategory(e.target.value)}
                disabled={isAnalyzing}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div
              className="bulk-dropzone"
              style={{ flex: 1, marginBottom: 0 }}
              onClick={() => !isAnalyzing && fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!isAnalyzing) addFiles(e.dataTransfer.files);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !isAnalyzing) {
                  fileInputRef.current?.click();
                }
              }}
            >
              <Upload size={22} color="#6f6a63" />
              <div>
                <strong>2. Select up to {MAX_PHOTOS} photos</strong>
                <span>
                  JPG, PNG, WebP, or AVIF · {rows.length} / {MAX_PHOTOS} selected
                </span>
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
          </div>

          {isAnalyzing && (
            <div className="bulk-progress-bar">
              <Sparkles size={15} />
              <span>
                Analyzing photo {progress.current} of {progress.total}...
              </span>
              <div className="goal-track" style={{ flex: 1 }}>
                <div
                  className="goal-fill"
                  style={{
                    width: `${
                      progress.total
                        ? Math.round((progress.current / progress.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          {rows.length > 0 && (
            <div className="bulk-table-wrap">
              <table className="bulk-table">
                <thead>
                  <tr>
                    <th>Photo</th>
                    <th>Category</th>
                    <th>Name *</th>
                    <th>Colour *</th>
                    <th>Pattern</th>
                    <th>Season</th>
                    <th>Formality</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const missingRequired = saveAttempted && isRowMissingRequired(row);
                    const isMismatched = row.status === "mismatch" || !row.categoryMatch;
                    return (
                      <tr
                        key={row.id}
                        className={
                          missingRequired || row.status === "failed" || isMismatched
                            ? "bulk-row-error"
                            : ""
                        }
                      >
                        <td>
                          <img
                            src={row.previewUrl}
                            alt={row.name || row.file.name}
                            className="bulk-thumb"
                          />
                        </td>
                        <td>
                          <select
                            className="input-control input-table"
                            value={row.category}
                            onChange={(e) =>
                              handleFieldChange(row.id, "category", e.target.value)
                            }
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            type="text"
                            className={`input-control input-table ${
                              saveAttempted && !row.name.trim() ? "input-invalid" : ""
                            }`}
                            placeholder="Required"
                            value={row.name}
                            onChange={(e) =>
                              handleFieldChange(row.id, "name", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            className={`input-control input-table ${
                              saveAttempted && !row.colour.trim() ? "input-invalid" : ""
                            }`}
                            placeholder="Required"
                            value={row.colour}
                            onChange={(e) =>
                              handleFieldChange(row.id, "colour", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            className="input-control input-table"
                            placeholder="Optional"
                            value={row.pattern}
                            onChange={(e) =>
                              handleFieldChange(row.id, "pattern", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <select
                            className="input-control input-table"
                            value={row.season}
                            onChange={(e) =>
                              handleFieldChange(row.id, "season", e.target.value)
                            }
                          >
                            {SEASONS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select
                            className="input-control input-table"
                            value={row.formality}
                            onChange={(e) =>
                              handleFieldChange(row.id, "formality", e.target.value)
                            }
                          >
                            {FORMALITIES.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <span className={`status-badge status-${row.status}`}>
                            {row.status === "analyzing"
                              ? "Analyzing..."
                              : row.status === "retrying"
                              ? `Retry ${row.retryCount}/${MAX_429_RETRIES}`
                              : row.status === "done"
                              ? "Ready"
                              : row.status === "mismatch"
                              ? "Mismatch"
                              : row.status === "failed"
                              ? "Failed"
                              : "Pending"}
                          </span>
                          {row.error && (
                            <div className="row-error-text" title={row.error}>
                              {row.error}
                            </div>
                          )}
                          {isMismatched &&
                            row.detectedCategory &&
                            row.detectedCategory !== "not_wardrobe_item" && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-compact"
                                style={{ marginTop: "0.3rem", fontSize: "0.7rem", padding: "0.2rem 0.5rem" }}
                                onClick={() =>
                                  handleFieldChange(
                                    row.id,
                                    "category",
                                    row.detectedCategory
                                  )
                                }
                              >
                                Switch to {row.detectedCategory}
                              </button>
                            )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => removeRow(row.id)}
                            disabled={isAnalyzing && row.status === "analyzing"}
                            title="Remove row"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="modal-footer">
            <div style={{ marginRight: "auto", display: "flex", gap: "0.5rem" }}>
              {failedCount > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleRetryFailed}
                  disabled={isAnalyzing || isSaving}
                >
                  <RefreshCw size={14} />
                  Retry failed ({failedCount})
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveAll}
              disabled={isAnalyzing || isSaving || rows.length === 0}
            >
              {isSaving
                ? "Saving..."
                : isAnalyzing
                ? "Analyzing..."
                : `Save all (${savableCount})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
