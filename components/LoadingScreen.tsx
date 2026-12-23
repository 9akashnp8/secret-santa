/**
 * While a page's data loads: plain cranberry, and only on a slow load a quiet
 * line. No globe or panel, so the page lands in its final layout instead of
 * jumping (or morphing) from a placeholder one.
 */
export function LoadingScreen() {
  return (
    <main className="loading">
      <p className="mut center" role="status">
        Checking the list twice…
      </p>
    </main>
  );
}
