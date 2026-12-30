import { SUPABASE_URL, SUPABASE_ANON_KEY, SITE_CONTENT_ID, STORAGE_BUCKET } from "./config.js?v=20261230c";
import { DEFAULT_CONTENT } from "./default-content.js?v=20261230c";

const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
let client = null;
if (configured) {
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
}

const LOCAL_KEY = "ko-studio-content-v1";

export function isBackendConfigured() { return configured; }
export function getSupabase() { return client; }

export function getLocalContent() {
  try {
    const stored = localStorage.getItem(LOCAL_KEY);
    return stored ? mergeContent(DEFAULT_CONTENT, JSON.parse(stored)) : structuredClone(DEFAULT_CONTENT);
  } catch {
    return structuredClone(DEFAULT_CONTENT);
  }
}

function mergeContent(base, incoming) {
  if (!incoming || typeof incoming !== "object") return structuredClone(base);
  const result = { ...base, ...incoming };
  for (const key of Object.keys(base)) {
    if (base[key] && incoming[key] && !Array.isArray(base[key]) && typeof base[key] === "object") {
      result[key] = { ...base[key], ...incoming[key] };
    }
  }
  return result;
}

export async function loadContent() {
  if (!client) return getLocalContent();
  try {
    const { data, error } = await client.from("site_content").select("content").eq("id", SITE_CONTENT_ID).maybeSingle();
    if (error) throw error;
    if (!data?.content) return structuredClone(DEFAULT_CONTENT);
    return mergeContent(DEFAULT_CONTENT, data.content);
  } catch (error) {
    console.warn("Could not load remote content; showing the default content.", error);
    return structuredClone(DEFAULT_CONTENT);
  }
}

export async function saveContent(content) {
  if (!client) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(content));
    return { local: true };
  }
  const { error } = await client.from("site_content").upsert({ id: SITE_CONTENT_ID, content, updated_at: new Date().toISOString() });
  if (error) throw error;
  return { local: false };
}

export async function uploadMedia(file) {
  if (!client) throw new Error("Connect Supabase to enable secure image uploads. You can use an image URL in local preview mode.");
  if (!file?.type?.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Please use an image smaller than 8 MB.");
  const safeName = file.name.toLowerCase().replace(/[^a-z0-9.-]+/g, "-");
  const path = `${Date.now()}-${crypto.randomUUID()}-${safeName}`;
  const { error } = await client.storage.from(STORAGE_BUCKET).upload(path, file, { cacheControl: "3600", upsert: false });
  if (error) throw error;
  const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function submitEnquiry(payload) {
  if (!client) {
    const key = "ko-studio-enquiries-v1";
    const existing = JSON.parse(localStorage.getItem(key) || "[]");
    existing.unshift({ ...payload, id: crypto.randomUUID(), created_at: new Date().toISOString(), status: "New" });
    localStorage.setItem(key, JSON.stringify(existing));
    return { local: true };
  }
  const { error } = await client.from("enquiries").insert(payload);
  if (error) throw error;
  return { local: false };
}

export async function listEnquiries() {
  if (!client) return JSON.parse(localStorage.getItem("ko-studio-enquiries-v1") || "[]");
  const { data, error } = await client.from("enquiries").select("*").order("created_at", { ascending: false }).limit(150);
  if (error) throw error;
  return data || [];
}

export async function updateEnquiryStatus(id, status) {
  if (!client) {
    const key = "ko-studio-enquiries-v1";
    const rows = JSON.parse(localStorage.getItem(key) || "[]").map(row => row.id === id ? { ...row, status } : row);
    localStorage.setItem(key, JSON.stringify(rows));
    return;
  }
  const { error } = await client.from("enquiries").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function deleteEnquiry(id) {
  if (!client) {
    const key = "ko-studio-enquiries-v1";
    localStorage.setItem(key, JSON.stringify(JSON.parse(localStorage.getItem(key) || "[]").filter(row => row.id !== id)));
    return;
  }
  const { error } = await client.from("enquiries").delete().eq("id", id);
  if (error) throw error;
}
