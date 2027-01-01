const API_BASE = import.meta.env.VITE_API_URL || "";

export function getImageUrl(imagePath) {
  if (!imagePath) return "";
  if (imagePath.startsWith("http")) return imagePath;
  return `${API_BASE}${imagePath}`;
}

function apiFetch(path, options = {}) {
  return fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
  });
}

export async function fetchCurrentUser() {
  const res = await apiFetch("/auth/me");
  if (res.status === 401) return null;
  if (!res.ok) {
    throw new Error("Failed to check session");
  }
  return res.json();
}

export async function loginUser({ email, password }) {
  const res = await apiFetch("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Login failed");
  }
  return res.json();
}

export async function registerUser({ name, email, password }) {
  const res = await apiFetch("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Registration failed");
  }
  return res.json();
}

export async function logoutUser() {
  await apiFetch("/auth/logout", { method: "POST" });
}

export async function fetchItems({ category = "", colour = "", q = "", signal } = {}) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (colour) params.set("colour", colour);
  if (q) params.set("q", q);

  const query = params.toString();
  const res = await apiFetch(`/items${query ? `?${query}` : ""}`, { signal });
  if (!res.ok) {
    throw new Error("Failed to load wardrobe items");
  }
  return res.json();
}

export async function fetchItem(id) {
  const res = await apiFetch(`/items/${id}`);
  if (!res.ok) {
    throw new Error("Failed to load item details");
  }
  return res.json();
}

export async function analyzeItemPhoto(file, category) {
  const formData = new FormData();
  formData.append("photo", file);
  if (category) {
    formData.append("category", category);
  }

  const res = await apiFetch("/items/analyze", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const error = new Error(err.detail || `AI analysis failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return res.json();
}

export async function createItem(formData) {
  const res = await apiFetch("/items", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to save item");
  }
  return res.json();
}

export async function createItemsBulk(items, files) {
  const formData = new FormData();
  formData.append("items_json", JSON.stringify(items));
  files.forEach((file) => {
    formData.append("photos", file);
  });

  const res = await apiFetch("/items/bulk", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to save items in bulk");
  }
  return res.json();
}

export async function updateItem(id, formData) {
  const res = await apiFetch(`/items/${id}`, {
    method: "PATCH",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to update item");
  }
  return res.json();
}

export async function deleteItem(id) {
  const res = await apiFetch(`/items/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to delete item");
  }
}

export async function suggestOutfits(occasion, season) {
  const res = await apiFetch("/suggest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ occasion, season }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Failed to generate outfits (${res.status})`);
  }
  return res.json();
}

export async function fetchProfile() {
  const res = await apiFetch("/profile");
  if (!res.ok) {
    throw new Error("Failed to load profile");
  }
  return res.json();
}

export async function saveProfile({ skin_tone, undertone }) {
  const res = await apiFetch("/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      skin_tone: skin_tone || null,
      undertone: undertone || null,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to save profile");
  }
  return res.json();
}

export async function detectSkinTone(file) {
  const formData = new FormData();
  formData.append("photo", file);

  const res = await apiFetch("/profile/detect-skin-tone", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Skin tone detection failed (${res.status})`);
  }
  return res.json();
}
