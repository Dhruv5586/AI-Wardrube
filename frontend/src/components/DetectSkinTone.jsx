import { useRef, useState } from "react";
import { Camera, Check, Sparkles } from "lucide-react";
import { detectSkinTone, saveProfile } from "../api";

const SKIN_TONE_OPTIONS = ["fair", "light", "medium", "tan", "deep"];
const UNDERTONE_OPTIONS = ["warm", "cool", "neutral"];

export default function DetectSkinTone({
  initialSkinTone = "",
  initialUndertone = "",
  onConfirmed,
  compact = false,
}) {
  const fileInputRef = useRef(null);

  const [consent, setConsent] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [confidence, setConfidence] = useState(null);
  const [showDropdowns, setShowDropdowns] = useState(false);
  const [skinTone, setSkinTone] = useState(initialSkinTone || "medium");
  const [undertone, setUndertone] = useState(initialUndertone || "neutral");
  const [confirmedMsg, setConfirmedMsg] = useState("");

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !consent) return;

    const validExt = /\.(jpe?g|png|webp)$/i.test(file.name);
    const validMime = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
    if (!validExt && !validMime) {
      setError("Please upload a JPG, PNG, or WEBP photo.");
      setShowDropdowns(true);
      return;
    }

    setDetecting(true);
    setError("");
    setConfirmedMsg("");
    setConfidence(null);

    try {
      const res = await detectSkinTone(file);
      setSkinTone(res.skin_tone);
      setUndertone(res.undertone);
      setConfidence(res.confidence);
      setShowDropdowns(true);
    } catch (err) {
      setError(
        err.message ||
          "Could not detect skin tone from this photo. You can choose manually below."
      );
      setShowDropdowns(true);
    } finally {
      setDetecting(false);
    }
  };

  const handleConfirm = async () => {
    setConfirming(true);
    setError("");
    setConfirmedMsg("");
    try {
      const updated = await saveProfile({
        skin_tone: skinTone,
        undertone,
      });
      setConfirmedMsg(
        `Saved: ${updated.skin_tone} skin tone, ${updated.undertone} undertone.`
      );
      if (onConfirmed) {
        onConfirmed(updated);
      }
    } catch (err) {
      setError(err.message || "Could not save profile.");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className={`detect-box ${compact ? "detect-box-compact" : ""}`}>
      <div className="detect-header">
        <div>
          <h3 className="block-title" style={{ fontSize: compact ? "1.2rem" : "1.35rem" }}>
            Detect from photo
          </h3>
          <p className="block-subtitle">
            Upload a JPG, PNG, or WEBP of one person&apos;s face. The photo is never stored or logged.
          </p>
        </div>
      </div>

      <label className="consent-row">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => {
            setConsent(e.target.checked);
            setError("");
          }}
        />
        <span>
          I consent to sending this photo to Google&apos;s Gemini API for skin tone detection.
        </span>
      </label>

      <div className="detect-actions-row">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!consent || detecting}
          onClick={() => fileInputRef.current?.click()}
        >
          <Camera size={16} />
          {detecting ? "Detecting..." : "Choose face photo"}
        </button>

        {!showDropdowns && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowDropdowns(true)}
          >
            Choose manually
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          hidden
          onChange={handleFileChange}
        />
      </div>

      {detecting && (
        <div className="ai-status-pill" style={{ marginTop: "0.75rem" }}>
          <Sparkles size={14} />
          Detecting skin tone...
        </div>
      )}

      {error && (
        <div className="error-banner" style={{ marginTop: "0.85rem", marginBottom: 0 }}>
          {error}
        </div>
      )}

      {confirmedMsg && (
        <div className="success-banner" style={{ marginTop: "0.85rem" }}>
          <Check size={16} />
          <span>{confirmedMsg}</span>
        </div>
      )}

      {showDropdowns && (
        <div className="detect-result-panel">
          {confidence && (
            <div style={{ marginBottom: "0.65rem" }}>
              <span className="status-badge status-done">
                Confidence: {confidence}
              </span>
            </div>
          )}

          <div className="detect-dropdowns">
            <div className="field">
              <label htmlFor="detect-skin-tone">Skin Tone</label>
              <select
                id="detect-skin-tone"
                className="input-control"
                value={skinTone}
                onChange={(e) => {
                  setSkinTone(e.target.value);
                  setConfirmedMsg("");
                }}
              >
                {SKIN_TONE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="detect-undertone">Undertone</label>
              <select
                id="detect-undertone"
                className="input-control"
                value={undertone}
                onChange={(e) => {
                  setUndertone(e.target.value);
                  setConfirmedMsg("");
                }}
              >
                {UNDERTONE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              disabled={confirming || detecting}
              onClick={handleConfirm}
            >
              <Check size={16} />
              {confirming ? "Saving..." : "Confirm"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
