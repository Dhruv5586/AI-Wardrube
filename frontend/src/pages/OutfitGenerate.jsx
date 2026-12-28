import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Camera,
  Plus,
  Sparkles,
  Upload,
} from "lucide-react";
import { analyzeItemPhoto, getImageUrl, suggestOutfits } from "../api";
import DetectSkinTone from "../components/DetectSkinTone";
import GarmentIllustration from "../components/GarmentIllustration";

function getSuggestedItemForMissing(cat, occasion) {
  const isFormal = occasion === "interview" || occasion === "festival or wedding";
  switch (cat) {
    case "top":
      return isFormal
        ? { name: "white shirt", colour: "white" }
        : { name: "white T-shirt", colour: "white" };
    case "bottom":
      return isFormal
        ? { name: "black trousers", colour: "black" }
        : { name: "blue jeans", colour: "blue" };
    case "shoes":
      return isFormal
        ? { name: "black shoes", colour: "black" }
        : { name: "white sneakers", colour: "white" };
    case "dress":
      return { name: "navy dress", colour: "navy" };
    case "outerwear":
      return { name: "black jacket", colour: "black" };
    case "sunglasses":
      return { name: "black sunglasses", colour: "black" };
    default:
      return { name: "brown bag", colour: "brown" };
  }
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
}

const OCCASIONS = [
  { value: "college", label: "College (casual, smart)" },
  { value: "casual outing", label: "Casual Outing (casual)" },
  { value: "interview", label: "Interview (formal, smart)" },
  { value: "party", label: "Party (smart, festive)" },
  { value: "festival or wedding", label: "Festival or Wedding (festive, formal)" },
];

const SEASONS = ["summer", "monsoon", "winter", "all"];

export default function OutfitGenerate({
  onBack,
  onAddMissingCategory,
  onAddAnalyzedItem,
}) {
  const [activeTab, setActiveTab] = useState("generate");

  // Part 1: Generate state
  const [occasion, setOccasion] = useState("college");
  const [season, setSeason] = useState("summer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [showDetect, setShowDetect] = useState(false);

  // Part 2: Analyze a photo state
  const fileInputRef = useRef(null);
  const analyzeReqRef = useRef(0);
  const [analyzeFile, setAnalyzeFile] = useState(null);
  const [analyzePreview, setAnalyzePreview] = useState("");
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [analyzeError, setAnalyzeError] = useState("");
  const [report, setReport] = useState(null);

  useEffect(() => {
    return () => {
      if (analyzePreview && analyzePreview.startsWith("blob:")) {
        URL.revokeObjectURL(analyzePreview);
      }
    };
  }, [analyzePreview]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await suggestOutfits(occasion, season);
      setResult(data);
    } catch (err) {
      setError(err.message || "Could not generate outfit suggestions.");
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (analyzePreview && analyzePreview.startsWith("blob:")) {
      URL.revokeObjectURL(analyzePreview);
    }

    // Clear old report & errors immediately on new photo
    setReport(null);
    setAnalyzeError("");
    setAnalyzeFile(file);
    setAnalyzePreview(URL.createObjectURL(file));

    const reqId = ++analyzeReqRef.current;
    setAnalyzingPhoto(true);
    try {
      const data = await analyzeItemPhoto(file);
      if (analyzeReqRef.current !== reqId) return;
      setReport(data);
    } catch (err) {
      if (analyzeReqRef.current !== reqId) return;
      setAnalyzeError(err.message || "Could not analyze this photo.");
    } finally {
      if (analyzeReqRef.current === reqId) {
        setAnalyzingPhoto(false);
      }
    }
  };

  return (
    <section className="outfit-generate-section">
      <div className="section-topbar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} />
          Back to Closet
        </button>
        <div>
          <p className="brand-eyebrow" style={{ marginBottom: "0.15rem" }}>
            Phase 3 · Outfit Stylist
          </p>
          <h2 className="section-heading">Outfit Generate</h2>
        </div>

        <div className="tab-switcher" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "generate"}
            className={`pill ${activeTab === "generate" ? "active" : ""}`}
            onClick={() => setActiveTab("generate")}
          >
            <Sparkles size={13} style={{ marginRight: "0.35rem", verticalAlign: "-2px" }} />
            Generate
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "analyze"}
            className={`pill ${activeTab === "analyze" ? "active" : ""}`}
            onClick={() => setActiveTab("analyze")}
          >
            <Camera size={13} style={{ marginRight: "0.35rem", verticalAlign: "-2px" }} />
            Analyze a photo
          </button>
        </div>
      </div>

      {activeTab === "generate" ? (
        <>
          <form className="suggest-controls" onSubmit={handleGenerate}>
            <div className="field" style={{ flex: "1 1 240px" }}>
              <label htmlFor="suggest-occasion">Occasion</label>
              <select
                id="suggest-occasion"
                className="input-control"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
              >
                {OCCASIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field" style={{ flex: "0 1 180px" }}>
              <label htmlFor="suggest-season">Season</label>
              <select
                id="suggest-season"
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

            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Sparkles size={16} />
              {loading ? "Generating..." : "Generate"}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowDetect((s) => !s)}
            >
              <Camera size={16} />
              Detect from photo
            </button>
          </form>

          {showDetect && (
            <DetectSkinTone
              compact
              onConfirmed={async () => {
                if (result) {
                  setLoading(true);
                  try {
                    const refreshed = await suggestOutfits(occasion, season);
                    setResult(refreshed);
                  } catch (err) {
                    setError(err.message || "Could not refresh outfits.");
                  } finally {
                    setLoading(false);
                  }
                }
              }}
            />
          )}

          {error && <div className="error-banner">{error}</div>}

          {result && (
            <div className="suggest-results">
              {result.missing_categories.length > 0 && (
                <div className="suggest-block">
                  <h3 className="block-title">You are missing</h3>
                  <p className="block-subtitle">
                    Add at least one suitable item for these required categories:
                  </p>
                  <div className="outfit-items-strip">
                    {result.missing_categories.map((cat) => {
                      const suggestion = getSuggestedItemForMissing(
                        cat,
                        result.occasion
                      );
                      return (
                        <div key={cat} className="outfit-mini-item to-get-card">
                          <div className="outfit-mini-photo">
                            <GarmentIllustration
                              name={suggestion.name}
                              category={cat}
                              colour={suggestion.colour}
                            />
                            <span className="ownership-badge ownership-toget">
                              To get
                            </span>
                          </div>
                          <span
                            className="outfit-mini-name"
                            title={`${capitalize(cat)} (example: ${suggestion.name})`}
                          >
                            {capitalize(cat)} (example: {suggestion.name})
                          </span>
                          <button
                            type="button"
                            className="btn btn-primary btn-compact"
                            style={{ width: "100%", marginTop: "0.25rem" }}
                            onClick={() => onAddMissingCategory(cat)}
                          >
                            <Plus size={13} />
                            Add item
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="suggest-block">
                <div className="block-header-row">
                  <h3 className="block-title">Wear this</h3>
                  {result.source === "rule_based" && (
                    <span className="status-badge status-analyzing">
                      Rule-based fallback
                    </span>
                  )}
                  {result.source === "ai" && (
                    <span className="status-badge status-done">AI Styled</span>
                  )}
                </div>

                {result.wear_this.length === 0 ? (
                  <div className="empty-state" style={{ padding: "2rem 1rem" }}>
                    <p style={{ margin: 0 }}>
                      No complete outfit could be built yet. Check "You are missing" above.
                    </p>
                  </div>
                ) : (
                  <div className="outfit-cards-grid">
                    {result.wear_this.map((outfit, idx) => (
                      <article key={idx} className="outfit-card">
                        <div className="outfit-card-header">
                          <span className="outfit-number">Outfit #{idx + 1}</span>
                          {outfit.colour_match && (
                            <span
                              className={`status-badge colour-match-${outfit.colour_match.toLowerCase()}`}
                            >
                              Colour match: {outfit.colour_match}
                            </span>
                          )}
                        </div>

                        <div className="outfit-items-strip">
                          {outfit.items.map((item) => (
                            <div key={item.id} className="outfit-mini-item">
                              <div className="outfit-mini-photo">
                                {item.image_path ? (
                                  <img
                                    src={getImageUrl(item.image_path)}
                                    alt={item.name}
                                  />
                                ) : (
                                  <GarmentIllustration
                                    name={item.name}
                                    category={item.category}
                                    colour={item.colour}
                                  />
                                )}
                                <span className="category-badge">{item.category}</span>
                                <span className="ownership-badge ownership-owned">
                                  In your closet
                                </span>
                              </div>
                              <span className="outfit-mini-name" title={item.name}>
                                {item.name}
                              </span>
                            </div>
                          ))}
                        </div>

                        <p className="outfit-reason">{outfit.reason}</p>
                    {outfit.colour_reason && (
                      <p className="outfit-colour-reason">{outfit.colour_reason}</p>
                    )}
                      </article>
                    ))}
                  </div>
                )}
              </div>

              {result.do_not_wear.length > 0 && (
                <div className="suggest-block">
                  <h3 className="block-title">Do not wear</h3>
                  <p className="block-subtitle">
                    Items in your closet excluded for {result.occasion} ({result.season}):
                  </p>
                  <div className="do-not-wear-grid">
                    {result.do_not_wear.map(({ item, reason }) => (
                      <div key={item.id} className="dnw-card">
                        <img
                          src={getImageUrl(item.image_path)}
                          alt={item.name}
                          className="dnw-thumb"
                        />
                        <div className="dnw-info">
                          <strong>{item.name}</strong>
                          <span className="dnw-meta">
                            {item.category} · {item.formality} · {item.season}
                          </span>
                          <span className="dnw-reason">
                            <AlertCircle size={13} />
                            {reason}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="analyze-panel">
          {analyzeError && <div className="error-banner">{analyzeError}</div>}

          <div className="analyze-layout">
            <div>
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
                {analyzePreview ? (
                  <>
                    <img src={analyzePreview} alt="Uploaded preview" />
                    <div className="photo-overlay">
                      {analyzingPhoto ? "Analyzing..." : "Click to change photo"}
                    </div>
                  </>
                ) : (
                  <>
                    <Upload size={26} color="#6f6a63" />
                    <p
                      style={{
                        fontSize: "0.9rem",
                        margin: "0.65rem 0 0.2rem",
                        fontWeight: 500,
                      }}
                    >
                      Upload a photo to analyze
                    </p>
                    <span style={{ fontSize: "0.76rem", color: "#6f6a63" }}>
                      JPG, PNG, WebP, or AVIF
                    </span>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleAnalyzeFileChange}
                />
              </div>

              {analyzingPhoto && (
                <div className="ai-status-pill">
                  <Sparkles size={14} />
                  Analyzing...
                </div>
              )}
            </div>

            <div className="report-card">
              {analyzingPhoto ? (
                <div className="report-placeholder">
                  <Sparkles size={24} color="#6f6a63" />
                  <p>Analyzing photo with Gemini...</p>
                </div>
              ) : report ? (
                <>
                  <div className="report-header">
                    <div>
                      <span className="brand-eyebrow" style={{ marginBottom: "0.2rem" }}>
                        AI Photo Report
                      </span>
                      <h3 className="block-title">{report.name}</h3>
                    </div>
                    {report.detected_category === "not_wardrobe_item" ? (
                      <span className="status-badge status-failed">
                        Not a wardrobe item
                      </span>
                    ) : (
                      <span className="status-badge status-done">
                        {report.detected_category}
                      </span>
                    )}
                  </div>

                  {report.detected_category === "not_wardrobe_item" && (
                    <div className="mismatch-banner" style={{ marginTop: "0.75rem" }}>
                      <div className="mismatch-message">
                        <AlertTriangle size={16} />
                        <span>
                          This image does not look like a wardrobe item, so it cannot be added to your closet.
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="detail-specs">
                    <div className="spec-box">
                      <span>Category</span>
                      <strong>{report.detected_category}</strong>
                    </div>
                    <div className="spec-box">
                      <span>Colours</span>
                      <strong>
                        {report.colour}
                        {report.secondary_colour ? ` / ${report.secondary_colour}` : ""}
                      </strong>
                    </div>
                    <div className="spec-box">
                      <span>Pattern</span>
                      <strong>{report.pattern || "—"}</strong>
                    </div>
                    <div className="spec-box">
                      <span>Season</span>
                      <strong>{report.season}</strong>
                    </div>
                    <div className="spec-box">
                      <span>Formality</span>
                      <strong>{report.formality}</strong>
                    </div>
                    <div className="spec-box">
                      <span>Photo Quality</span>
                      <strong>{report.photo_quality}</strong>
                    </div>
                  </div>

                  <div className="report-extra">
                    <div>
                      <span className="report-label">Occasions</span>
                      <div className="item-meta" style={{ marginTop: "0.3rem" }}>
                        {report.occasions.length > 0 ? (
                          report.occasions.map((occ) => (
                            <span key={occ} className="meta-chip">
                              {occ}
                            </span>
                          ))
                        ) : (
                          <span className="meta-chip">None</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <span className="report-label">Style Tip</span>
                      <p className="report-tip">{report.style_tip}</p>
                    </div>
                  </div>

                  {report.detected_category !== "not_wardrobe_item" && (
                    <div className="modal-footer" style={{ paddingLeft: 0, paddingRight: 0 }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() =>
                          onAddAnalyzedItem({
                            file: analyzeFile,
                            category: report.detected_category,
                            name: report.name,
                            colour: report.colour,
                            pattern: report.pattern || "",
                            season: report.season,
                            formality: report.formality,
                          })
                        }
                      >
                        <Plus size={16} />
                        Add to closet
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="report-placeholder">
                  <Camera size={28} strokeWidth={1.4} color="#6f6a63" />
                  <p>
                    Upload a photo on the left to see category, colours, pattern, season, formality, occasions, photo quality, and a style tip.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
