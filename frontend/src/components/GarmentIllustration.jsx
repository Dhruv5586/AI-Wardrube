import { useState } from "react";

const COLOUR_MAP = {
  white: "#ffffff",
  ivory: "#faf6ee",
  cream: "#f5efe0",
  beige: "#dfd3be",
  khaki: "#c3b091",
  tan: "#c89f72",
  brown: "#7b4f32",
  black: "#242220",
  charcoal: "#3d3b38",
  grey: "#8e8c88",
  gray: "#8e8c88",
  navy: "#1f305e",
  blue: "#3b6fb6",
  sky: "#89b7e8",
  red: "#b83b3b",
  maroon: "#6e222a",
  burgundy: "#6e222a",
  pink: "#e295a8",
  green: "#3e7a52",
  olive: "#636b3e",
  yellow: "#e5c14f",
  orange: "#d97a38",
  purple: "#6c4b8c",
};

function resolveFillColour(colour = "") {
  const clean = colour.trim().toLowerCase();
  if (!clean) return "#e5dfd5";
  if (COLOUR_MAP[clean]) return COLOUR_MAP[clean];
  for (const [key, hex] of Object.entries(COLOUR_MAP)) {
    if (clean.includes(key)) return hex;
  }
  return "#e5dfd5";
}

function detectGarmentType(name = "", category = "") {
  const text = `${name} ${category}`.toLowerCase();
  if (text.includes("t-shirt") || text.includes("tshirt") || text.includes("tee")) {
    return "t-shirt";
  }
  if (text.includes("shirt")) return "shirt";
  if (text.includes("jeans") || text.includes("denim")) return "jeans";
  if (text.includes("trouser") || text.includes("pant") || text.includes("chino")) {
    return "trousers";
  }
  if (text.includes("skirt")) return "skirt";
  if (text.includes("dress") || text.includes("gown")) return "dress";
  if (text.includes("jacket") || text.includes("blazer") || text.includes("coat")) {
    return "jacket";
  }
  if (text.includes("sneaker") || text.includes("trainer")) return "sneakers";
  if (text.includes("shoe") || text.includes("loafer") || text.includes("boot") || text.includes("heel")) {
    return "shoes";
  }
  if (text.includes("sunglass") || text.includes("shade")) return "sunglasses";
  if (text.includes("watch")) return "watch";
  if (text.includes("bag") || text.includes("tote") || text.includes("purse")) {
    return "bag";
  }
  if (text.includes("belt")) return "belt";

  // Generic fallback per category
  switch (category) {
    case "top":
      return "shirt";
    case "bottom":
      return "trousers";
    case "dress":
      return "dress";
    case "outerwear":
      return "jacket";
    case "shoes":
      return "shoes";
    case "sunglasses":
      return "sunglasses";
    case "accessory":
    default:
      return "bag";
  }
}

function slugify(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function GarmentSvg({ type, fill }) {
  const stroke = "#2c2a28";
  const common = {
    fill,
    stroke,
    strokeWidth: 2.2,
    strokeLinejoin: "round",
    strokeLinecap: "round",
  };

  switch (type) {
    case "t-shirt":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path
            d="M36 24 L20 38 L28 56 L38 50 L38 114 L82 114 L82 50 L92 56 L100 38 L84 24 L72 28 C67 34 53 34 48 28 Z"
            {...common}
          />
        </svg>
      );
    case "shirt":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path
            d="M42 22 L20 38 L26 62 L38 58 L38 116 L82 116 L82 58 L94 62 L100 38 L78 22 L60 32 Z"
            {...common}
          />
          <path d="M60 32 L60 116" stroke={stroke} strokeWidth="1.8" fill="none" />
          <path d="M46 22 L60 36 L74 22" stroke={stroke} strokeWidth="1.8" fill="none" />
        </svg>
      );
    case "jeans":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path
            d="M36 22 L84 22 L88 118 L66 118 L60 64 L54 118 L32 118 Z"
            {...common}
          />
          <path d="M36 32 L84 32" stroke={stroke} strokeWidth="1.6" fill="none" />
          <path d="M60 22 L60 44" stroke={stroke} strokeWidth="1.6" fill="none" />
        </svg>
      );
    case "trousers":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path
            d="M38 22 L82 22 L86 118 L65 118 L60 62 L55 118 L34 118 Z"
            {...common}
          />
          <path d="M48 34 L46 72 M72 34 L74 72" stroke={stroke} strokeWidth="1.3" fill="none" />
        </svg>
      );
    case "skirt":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path d="M40 28 L80 28 L94 112 L26 112 Z" {...common} />
          <path d="M40 36 L80 36" stroke={stroke} strokeWidth="1.8" fill="none" />
        </svg>
      );
    case "dress":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path
            d="M44 20 L48 44 L36 62 L28 118 L92 118 L84 62 L72 44 L76 20 L66 20 L60 32 L54 20 Z"
            {...common}
          />
          <path d="M42 58 L78 58" stroke={stroke} strokeWidth="1.6" fill="none" />
        </svg>
      );
    case "jacket":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path
            d="M42 22 L20 38 L22 92 L36 92 L38 56 L38 116 L82 116 L82 56 L84 92 L98 92 L100 38 L78 22 L60 36 Z"
            {...common}
          />
          <path d="M60 36 L60 116" stroke={stroke} strokeWidth="1.8" fill="none" />
          <path d="M44 22 L56 46 M76 22 L64 46" stroke={stroke} strokeWidth="1.8" fill="none" />
        </svg>
      );
    case "sneakers":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path
            d="M22 54 L46 54 L58 72 L96 78 C102 80 104 92 98 96 L22 96 Z"
            {...common}
          />
          <path d="M22 88 L100 88" stroke={stroke} strokeWidth="2" fill="none" />
          <path d="M56 66 L64 62 M64 70 L72 66" stroke={stroke} strokeWidth="1.8" fill="none" />
        </svg>
      );
    case "shoes":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path
            d="M22 56 L46 56 L58 72 L96 78 C102 80 104 90 98 94 L46 94 L42 88 L36 88 L36 94 L22 94 Z"
            {...common}
          />
        </svg>
      );
    case "sunglasses":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <rect x="18" y="54" width="36" height="24" rx="7" {...common} />
          <rect x="66" y="54" width="36" height="24" rx="7" {...common} />
          <path d="M54 62 Q60 56 66 62" stroke={stroke} strokeWidth="2.4" fill="none" />
          <path d="M18 60 L10 56 M102 60 L110 56" stroke={stroke} strokeWidth="2.2" fill="none" />
        </svg>
      );
    case "watch":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <rect x="48" y="20" width="24" height="26" rx="4" {...common} />
          <rect x="48" y="94" width="24" height="26" rx="4" {...common} />
          <circle cx="60" cy="70" r="24" {...common} />
          <path d="M60 56 L60 70 L70 76" stroke={stroke} strokeWidth="2" fill="none" />
        </svg>
      );
    case "belt":
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <rect x="14" y="60" width="92" height="20" rx="5" {...common} />
          <rect x="46" y="56" width="24" height="28" rx="4" fill="#ffffff" stroke={stroke} strokeWidth="2.2" />
          <path d="M58 60 L58 80" stroke={stroke} strokeWidth="2" fill="none" />
        </svg>
      );
    case "bag":
    default:
      return (
        <svg viewBox="0 0 120 140" className="garment-svg" aria-hidden="true">
          <path d="M44 46 C44 28 76 28 76 46" stroke={stroke} strokeWidth="2.4" fill="none" />
          <rect x="26" y="46" width="68" height="66" rx="8" {...common} />
          <path d="M26 64 L94 64" stroke={stroke} strokeWidth="1.6" fill="none" />
        </svg>
      );
  }
}

export default function GarmentIllustration({ name, category, colour }) {
  const [sampleFailed, setSampleFailed] = useState(false);

  const type = detectGarmentType(name, category);
  const fill = resolveFillColour(colour);
  const colourSlug = slugify(colour || "");
  const typeSlug = slugify(type);
  const sampleSrc = colourSlug
    ? `/samples/${colourSlug}-${typeSlug}.jpg`
    : `/samples/${typeSlug}.jpg`;

  if (!sampleFailed) {
    return (
      <img
        src={sampleSrc}
        alt={name || type}
        onError={() => setSampleFailed(true)}
      />
    );
  }

  return (
    <div className="garment-svg-wrap">
      <GarmentSvg type={type} fill={fill} />
    </div>
  );
}
