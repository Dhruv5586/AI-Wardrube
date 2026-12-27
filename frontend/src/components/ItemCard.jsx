import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { getImageUrl } from "../api";

export default function ItemCard({ item, onView, onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <article className="item-card">
      <div className="item-image-wrap" onClick={() => onView(item)}>
        <img src={getImageUrl(item.image_path)} alt={item.name} loading="lazy" />
        <span className="category-badge">{item.category}</span>
      </div>

      <div className="item-body">
        <h3 className="item-title" onClick={() => onView(item)}>
          {item.name}
        </h3>

        <div className="item-meta">
          <span className="meta-chip">{item.colour}</span>
          {item.pattern && <span className="meta-chip">{item.pattern}</span>}
          <span className="meta-chip">{item.season}</span>
          <span className="meta-chip">{item.formality}</span>
        </div>

        <div className="item-actions">
          {confirming ? (
            <>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="icon-btn danger"
                onClick={() => onDelete(item.id)}
              >
                Confirm
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onEdit(item)}
                title="Edit item"
              >
                <Pencil size={13} />
                Edit
              </button>
              <button
                type="button"
                className="icon-btn danger"
                onClick={() => setConfirming(true)}
                title="Delete item"
              >
                <Trash2 size={13} />
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
