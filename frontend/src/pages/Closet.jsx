import { useCallback, useEffect, useState } from "react";
import { Layers, LogOut, Palette, Plus, Shirt, Sparkles, X } from "lucide-react";
import {
  createItem,
  deleteItem,
  fetchItems,
  getImageUrl,
  updateItem,
} from "../api";
import FilterBar from "../components/FilterBar";
import ItemCard from "../components/ItemCard";
import BulkUpload from "./BulkUpload";
import ItemForm from "./ItemForm";
import OutfitGenerate from "./OutfitGenerate";
import Profile from "./Profile";

const PHASE_1_TARGET = 20;

export default function Closet({ user, onLogout }) {
  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [colourFilter, setColourFilter] = useState("");

  const [activeView, setActiveView] = useState("closet");
  const [formOpen, setFormOpen] = useState(false);
  const [formDefaultCategory, setFormDefaultCategory] = useState("top");
  const [formPrefillData, setFormPrefillData] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [viewingItem, setViewingItem] = useState(null);

  const loadItems = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");
      try {
        const data = await fetchItems({
          category: selectedCategory,
          colour: colourFilter,
          q: searchQuery,
          signal,
        });
        setItems(data);

        if (!selectedCategory && !colourFilter && !searchQuery) {
          setTotalCount(data.length);
        }
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message || "Could not load your closet.");
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [selectedCategory, colourFilter, searchQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    const delay = selectedCategory || colourFilter || searchQuery ? 220 : 0;
    const timer = setTimeout(() => {
      loadItems(controller.signal);
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadItems, selectedCategory, colourFilter, searchQuery]);

  const handleSave = async (formData, itemId) => {
    if (itemId) {
      const updated = await updateItem(itemId, formData);
      setItems((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } else {
      const created = await createItem(formData);
      setItems((prev) => [created, ...prev]);
      setTotalCount((c) => c + 1);
    }
    setFormOpen(false);
    setEditingItem(null);
    setFormPrefillData(null);
  };

  const handleBulkItemsSaved = (createdItems) => {
    setItems((prev) => [...createdItems, ...prev]);
    setTotalCount((c) => c + createdItems.length);
  };

  const handleDelete = async (id) => {
    try {
      await deleteItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setTotalCount((c) => Math.max(0, c - 1));
      if (viewingItem?.id === id) {
        setViewingItem(null);
      }
    } catch (err) {
      setError(err.message || "Could not delete item.");
    }
  };

  const progressPct = Math.min(100, Math.round((totalCount / PHASE_1_TARGET) * 100));

  return (
    <div className="app-shell">
      <header className="closet-header">
        <div>
          <p className="brand-eyebrow">Phase 1 · Digital Closet</p>
          <h1 className="brand-title">AI Wardrobe</h1>
        </div>

        <div className="header-actions">
          <div className="goal-pill" title="Phase 1 goal: save 20 wardrobe items">
            <div className="goal-label">
              <span>Closet Goal</span>
              <strong>
                {totalCount} / {PHASE_1_TARGET} items
              </strong>
            </div>
            <div className="goal-track">
              <div
                className={`goal-fill ${totalCount >= PHASE_1_TARGET ? "complete" : ""}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setBulkOpen(true)}
          >
            <Layers size={16} />
            Bulk Add
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingItem(null);
              setFormPrefillData(null);
              setFormDefaultCategory("top");
              setFormOpen(true);
            }}
          >
            <Plus size={16} />
            Add Item
          </button>

          <button
            type="button"
            className={`btn ${activeView === "generate" ? "btn-primary" : "btn-secondary"}`}
            onClick={() =>
              setActiveView((v) => (v === "generate" ? "closet" : "generate"))
            }
          >
            <Sparkles size={16} />
            Outfit Generate
          </button>

          <button
            type="button"
            className={`btn ${activeView === "profile" ? "btn-primary" : "btn-secondary"}`}
            onClick={() =>
              setActiveView((v) => (v === "profile" ? "closet" : "profile"))
            }
          >
            <Palette size={16} />
            Profile
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onLogout}
            title={`Signed in as ${user?.email || ""}`}
          >
            <LogOut size={16} />
            Logout ({user?.name})
          </button>
        </div>
      </header>

      {activeView === "profile" ? (
        <Profile onBack={() => setActiveView("closet")} />
      ) : activeView === "generate" ? (
        <OutfitGenerate
          onBack={() => setActiveView("closet")}
          onAddMissingCategory={(cat) => {
            setEditingItem(null);
            setFormPrefillData(null);
            setFormDefaultCategory(cat);
            setFormOpen(true);
          }}
          onAddAnalyzedItem={(prefill) => {
            setEditingItem(null);
            setFormPrefillData(prefill);
            setFormDefaultCategory(prefill.category || "top");
            setFormOpen(true);
          }}
        />
      ) : (
        <>
          <FilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            colourFilter={colourFilter}
            onColourChange={setColourFilter}
            onClear={() => {
              setSearchQuery("");
              setSelectedCategory("");
              setColourFilter("");
            }}
          />

          {error && <div className="error-banner">{error}</div>}

          {loading ? (
            <div className="empty-state">
              <p>Loading your wardrobe...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <Shirt size={36} strokeWidth={1.4} color="#6f6a63" style={{ marginBottom: "0.75rem" }} />
              <h2>
                {totalCount === 0 ? "Your digital closet is empty" : "No matching items"}
              </h2>
              <p>
                {totalCount === 0
                  ? "Start by uploading your first garment, shoes, sunglasses, or accessory."
                  : "Try clearing or adjusting your search and category filters."}
              </p>
              {totalCount === 0 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setEditingItem(null);
                    setFormDefaultCategory("top");
                    setFormOpen(true);
                  }}
                >
                  <Plus size={16} />
                  Upload First Item
                </button>
              )}
            </div>
          ) : (
            <main className="closet-grid">
              {items.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  onView={(it) => setViewingItem(it)}
                  onEdit={(it) => {
                    setEditingItem(it);
                    setFormOpen(true);
                  }}
                  onDelete={handleDelete}
                />
              ))}
            </main>
          )}
        </>
      )}

      {formOpen && (
        <ItemForm
          initialItem={editingItem}
          defaultCategory={formDefaultCategory}
          prefillData={formPrefillData}
          onSubmit={handleSave}
          onClose={() => {
            setFormOpen(false);
            setEditingItem(null);
            setFormPrefillData(null);
          }}
        />
      )}

      {bulkOpen && (
        <BulkUpload
          onItemsSaved={handleBulkItemsSaved}
          onClose={() => setBulkOpen(false)}
        />
      )}

      {viewingItem && (
        <div className="modal-backdrop" onClick={() => setViewingItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{viewingItem.name}</h2>
              <button
                type="button"
                className="close-btn"
                onClick={() => setViewingItem(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="detail-layout">
                <div className="detail-photo">
                  <img
                    src={getImageUrl(viewingItem.image_path)}
                    alt={viewingItem.name}
                  />
                </div>

                <div>
                  <div className="detail-specs">
                    <div className="spec-box">
                      <span>Category</span>
                      <strong>{viewingItem.category}</strong>
                    </div>
                    <div className="spec-box">
                      <span>Colour</span>
                      <strong>{viewingItem.colour}</strong>
                    </div>
                    <div className="spec-box">
                      <span>Pattern</span>
                      <strong>{viewingItem.pattern || "—"}</strong>
                    </div>
                    <div className="spec-box">
                      <span>Season</span>
                      <strong>{viewingItem.season}</strong>
                    </div>
                    <div className="spec-box">
                      <span>Formality</span>
                      <strong>{viewingItem.formality}</strong>
                    </div>
                    <div className="spec-box">
                      <span>Added</span>
                      <strong>
                        {new Date(viewingItem.created_at).toLocaleDateString()}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleDelete(viewingItem.id)}
                >
                  Delete Item
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const target = viewingItem;
                    setViewingItem(null);
                    setEditingItem(target);
                    setFormOpen(true);
                  }}
                >
                  Edit Item
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
