export function TheirWishlist({ name, text }: { name: string; text: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--brass-hi)" }}>{name}’s wishlist</h2>
      {text ? (
        <p className="wishlist-text">{text}</p>
      ) : (
        <p className="mut">Nothing yet. {name} is keeping you guessing. Check back later.</p>
      )}
    </div>
  );
}
