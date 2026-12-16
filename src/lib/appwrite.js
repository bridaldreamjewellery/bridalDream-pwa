import { Account, Client, ID, Query, Storage, TablesDB } from "appwrite";
import config from "../../env/var";
import { gatewayFetch, gatewayUpload, USE_GATEWAY } from "./gateway";

export let account;
export let tablesDB;
export let storage;

const databaseId = config.databaseId;
const tableIds = {
  products: config.products_tableId,
  sales: config.sales_tableId,
  orders: config.orders_tableId,
};
const bucketId = config.bucketId;

if (!USE_GATEWAY) {
  const client = new Client()
    .setEndpoint(config.projectEndPoint)
    .setProject(config.projectId);
  account = new Account(client);
  tablesDB = new TablesDB(client);
  storage = new Storage(client);
}

export class ApiError extends Error {
  constructor(status, type, message) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.type = type;
  }
}

function appwriteError(error) {
  return new ApiError(
    Number(error?.code) || 502,
    error?.type ?? "appwrite_error",
    error?.message ?? "The Appwrite request failed."
  );
}

async function directApiFetch(path, options = {}) {
  const url = new URL(path, "http://localhost");
  const parts = url.pathname.split("/").filter(Boolean);
  const [, type, tableName, rows, rowId] = parts;
  const tableId = tableIds[tableName];
  const method = options.method ?? "GET";

  if (type !== "tables" || rows !== "rows" || !tableId || parts.length > 5) {
    throw new ApiError(404, "not_found", "Not found.");
  }

  const ids = { databaseId, tableId };
  try {
    if (!rowId && method === "GET") {
      const since = url.searchParams.get("since") || "1970-01-01T00:00:00.000Z";
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 100));
      const cursor = url.searchParams.get("cursor");
      const queries = [
        Query.greaterThanEqual("$updatedAt", since),
        Query.orderAsc("$updatedAt"),
        Query.limit(limit),
      ];
      if (cursor) queries.push(Query.cursorAfter(cursor));
      const result = await tablesDB.listRows({ ...ids, queries });
      return { rows: result.rows };
    }

    if (!rowId && method === "POST") {
      const { id, data } = JSON.parse(options.body);
      await tablesDB.createRow({ ...ids, rowId: id, data });
      return { ok: true };
    }

    if (rowId && method === "GET") {
      return { row: await tablesDB.getRow({ ...ids, rowId }) };
    }

    if (rowId && method === "PATCH") {
      const { data } = JSON.parse(options.body);
      await tablesDB.updateRow({ ...ids, rowId, data });
      return { ok: true };
    }

    if (rowId && method === "DELETE") {
      await tablesDB.deleteRow({ ...ids, rowId });
      return { ok: true };
    }

    throw new ApiError(404, "not_found", "Not found.");
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw appwriteError(error);
  }
}

export async function apiFetch(path, options = {}) {
  if (USE_GATEWAY) return gatewayFetch(path, options);
  if (path.startsWith("/api/tables/")) return directApiFetch(path, options);

  const response = await fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  let body = null;
  const text = await response.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error?.type ?? "request_failed",
      body?.error?.message ?? "The request was refused."
    );
  }
  return body;
}

/** Uploads one image to the product-images bucket under the id the phone already chose. */
export async function uploadFile(fileId, blob, name = "photo.webp") {
  if (USE_GATEWAY) return gatewayUpload(fileId, blob, name);
  try {
    const file = new File([blob], name, { type: blob.type });
    await storage.createFile({ bucketId, fileId, file });
  } catch (error) {
    throw appwriteError(error);
  }
}

/** Address of an uploaded image (the bucket is public to read). */
export function fileUrl(fileId) {
  if (!fileId) return null;
  if (USE_GATEWAY) return `/api/files/${fileId}`;
  return `${config.projectEndPoint}/storage/buckets/${bucketId}/files/${fileId}/view?project=${config.projectId}`;
}

export { ID };