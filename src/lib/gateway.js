import { ApiError } from "./appwrite";

/*
  Gateway mode: used on the live Vercel site.

  The mode is chosen by the build, not by a setting in the code:
  - Your own computer: .env has BRIDAL_DREAM_* variables -> the app talks to
    Appwrite directly (the existing behaviour in appwrite.js).
  - Vercel: NO BRIDAL_DREAM_* variables are set there, so the built app contains
    no Appwrite ids and sends every request to /api/* (api/[...path].js).
*/
export const USE_GATEWAY = !import.meta.env.BRIDAL_DREAM_PROJECT_ID;

/** A real network call to this site's /api. Returns the parsed JSON or throws an ApiError. */
export async function gatewayFetch(path, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new ApiError(0, "network", error?.message || "No connection.");
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    /* not JSON: handled below */
  }

  if (!response.ok) {
    const e = payload?.error ?? {};
    throw new ApiError(
      e.code ?? response.status,
      e.type ?? "http_error",
      e.message ?? `The request failed (${response.status}).`
    );
  }
  if (payload === null) {
    // a 200 that is not JSON usually means /api is not running (the app page came back instead)
    console.error(`[gateway] ${method} ${path} did not return JSON. Is the /api function deployed?`);
    throw new ApiError(502, "bad_response", "The server sent an unexpected reply.");
  }
  return payload;
}

/** Login, session check and logout through the gateway. Each login/me call returns { id, name, email, labels }. */
export const gatewayAuth = {
  login: async (email, password) => (await gatewayFetch("/api/login", { method: "POST", body: { email, password } })).user,
  me: async () => (await gatewayFetch("/api/me")).user,
  logout: () => gatewayFetch("/api/logout", { method: "POST" }),
};

/** Uploads one image through the gateway. */
export async function gatewayUpload(fileId, blob, name) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  await gatewayFetch("/api/files", {
    method: "POST",
    body: { id: fileId, name, mime: blob.type, data: btoa(binary) },
  });
}