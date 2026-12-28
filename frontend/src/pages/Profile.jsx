import { useEffect, useState } from "react";
import { ArrowLeft, Check, Palette } from "lucide-react";
import { fetchProfile, saveProfile } from "../api";
import DetectSkinTone from "../components/DetectSkinTone";

const SKIN_TONES = [
  { value: "", label: "Not set", swatch: "linear-gradient(135deg, #f3efe9 45%, #d6cfc4 55%)" },
  { value: "fair", label: "Fair", swatch: "#f7dfd0" },
  { value: "light", label: "Light", swatch: "#ecc4a8" },
  { value: "medium", label: "Medium", swatch: "#d49e78" },
  { value: "tan", label: "Tan", swatch: "#b0764d" },
  { value: "deep", label: "Deep", swatch: "#6b422b" },
];

const UNDERTONES = [
  {
    value: "",
    label: "Not set",
    description: "Disable colour scoring and use default ranking",
    swatches: ["#e6e0d6", "#d6cfc4"],
  },
  {
    value: "warm",
    label: "Warm",
    description: "Golden, peach, or olive undertones",
    swatches: ["#d4a359", "#636b3e", "#c87544"],
  },
  {
    value: "cool",
    label: "Cool",
    description: "Pink, rosy, or bluish undertones",
    swatches: ["#3b6fb6", "#8c4a73", "#a7b4c9"],
  },
  {
    value: "neutral",
    label: "Neutral",
    description: "Balanced mix of warm and cool tones",
    swatches: ["#5b8c7d", "#c8a4a5", "#dfd3be"],
  },
];

export default function Profile({ onBack }) {
  const [skinTone, setSkinTone] = useState("");
  const [undertone, setUndertone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchProfile()
      .then((data) => {
        if (!active) return;
        setSkinTone(data.skin_tone || "");
        setUndertone(data.undertone || "");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Could not load profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      const updated = await saveProfile({
        skin_tone: skinTone || null,
        undertone: undertone || null,
      });
      setSkinTone(updated.skin_tone || "");
      setUndertone(updated.undertone || "");
      setSavedMsg("Profile saved. Outfit suggestions will now use your colour preferences.");
    } catch (err) {
      setError(err.message || "Could not save profile.");
    } finally {
      setSaving(false);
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
            Phase 4 · Colour Matching
          </p>
          <h2 className="section-heading">Style Profile</h2>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">
          <p>Loading profile...</p>
        </div>
      ) : (
        <form className="profile-card" onSubmit={handleSave}>
          {error && <div className="error-banner">{error}</div>}
          {savedMsg && (
            <div className="success-banner" role="status">
              <Check size={16} />
              <span>{savedMsg}</span>
            </div>
          )}

          <div className="profile-group">
            <h3 className="block-title">Skin Tone</h3>
            <p className="block-subtitle">
              Choose the closest shade, or leave as Not set.
            </p>
            <div className="swatch-grid">
              {SKIN_TONES.map((st) => (
                <button
                  key={st.value || "unset"}
                  type="button"
                  className={`swatch-option ${skinTone === st.value ? "active" : ""}`}
                  onClick={() => {
                    setSkinTone(st.value);
                    setSavedMsg("");
                  }}
                >
                  <span
                    className="swatch-circle"
                    style={{ background: st.swatch }}
                  />
                  <span className="swatch-label">{st.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="profile-group">
            <h3 className="block-title">Undertone</h3>
            <p className="block-subtitle">
              Used to rank outfits higher when near-face colours flatter your undertone.
            </p>
            <div className="undertone-grid">
              {UNDERTONES.map((ut) => (
                <button
                  key={ut.value || "unset"}
                  type="button"
                  className={`undertone-option ${undertone === ut.value ? "active" : ""}`}
                  onClick={() => {
                    setUndertone(ut.value);
                    setSavedMsg("");
                  }}
                >
                  <div className="undertone-swatches">
                    {ut.swatches.map((hex, i) => (
                      <span
                        key={i}
                        className="swatch-mini"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <strong>{ut.label}</strong>
                  <span>{ut.description}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="modal-footer" style={{ paddingLeft: 0, paddingRight: 0 }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Palette size={16} />
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>

          <DetectSkinTone
            initialSkinTone={skinTone}
            initialUndertone={undertone}
            onConfirmed={(updated) => {
              setSkinTone(updated.skin_tone || "");
              setUndertone(updated.undertone || "");
              setSavedMsg(
                "Profile saved from photo detection. Outfit suggestions will use your colour preferences."
              );
            }}
          />
        </form>
      )}
    </section>
  );
}
