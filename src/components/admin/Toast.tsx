"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

const MESSAGES: Record<string, [string, "ok" | "bad"]> = {
  saved: ["Changes saved.", "ok"], published: ["Product published.", "ok"], draft: ["Product moved to drafts.", "ok"],
  archived: ["Product archived.", "ok"], deleted: ["Product deleted.", "ok"],
  archive_first: ["Archive the product before deleting it.", "bad"], error: ["Something went wrong. Please try again.", "bad"],
  self: ["You cannot change your own role or deactivate yourself.", "bad"], last_super: ["At least one active Super Admin is required.", "bad"],
};

export function Toast() {
  const key = useSearchParams().get("msg") ?? "";
  const [hidden, setHidden] = useState<string>("");
  useEffect(() => {
    const t = setTimeout(() => setHidden(key), 5000);
    return () => clearTimeout(t);
  }, [key]);
  const m = MESSAGES[key];
  if (!m || hidden === key) return null;
  return <div className={`toast toast-${m[1]}`} role={m[1] === "bad" ? "alert" : "status"}>{m[0]}</div>;
}
