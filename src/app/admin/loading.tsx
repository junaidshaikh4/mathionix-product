export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="skeleton" style={{ width: "30%", height: "2rem", marginBottom: "1.5rem" }} />
      <div className="skeleton" style={{ width: "100%", height: "6rem" }} />
      <div className="skeleton" style={{ width: "100%", height: "6rem" }} />
    </div>
  );
}
