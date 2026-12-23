"use client";

import { useEffect, useState } from "react";

/** File input with a preview of the newly selected images (client-side checks are advisory; the server re-validates). */
export function ImageInput({ name, label, multiple = false }: { name: string; label: string; multiple?: boolean }) {
  const [urls, setUrls] = useState<string[]>([]);
  const [error, setError] = useState("");
  useEffect(() => () => urls.forEach(URL.revokeObjectURL), [urls]);
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name} name={name} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          const bad = files.find((f) => f.size > 5 * 1024 * 1024);
          setError(bad ? `${bad.name} is larger than 5 MB.` : "");
          if (bad) e.target.value = "";
          setUrls(bad ? [] : files.map((f) => URL.createObjectURL(f)));
        }}
      />
      {error && <p className="err" role="alert">{error}</p>}
      <div className="thumbs">{urls.map((u) => <img key={u} src={u} alt="Selected file preview" />)}</div>
    </div>
  );
}
