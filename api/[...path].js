import { Account, Client, InputFile, Query, Storage, TablesDB } from "node-appwrite";

/*
  Vercel gateway between the admin app and Appwrite (used on the live site).

  The browser only calls /api/* on this site. The Appwrite project id, database
  id, table ids and API key exist here as Vercel environment variables and are
  never sent to the browser.

  - Login: the API key is used ONLY to create the session (Appwrite's server-side
    login flow). The session secret goes into an HttpOnly cookie, so page
    JavaScript cannot read it.
  - Every table call runs as the logged-in admin, so Appwrite's own permissions
    (label:admin) still decide what is allowed.
  - This is NOT an open proxy: only the routes and tables listed below exist.

  Routes: POST /api/login, POST /api/logout, GET /api/me,
          GET|POST /api/tables/<table>/rows, GET|PATCH /api/tables/<table>/rows/<id>
*/

const COOKIE = "bd_session";
const ALLOWED_LABELS = ["admin"]; // who may use the app
const MAX_BODY = 100_000; // bytes
const MAX_UPLOAD = 5_000_000; // bytes
const PAGE_MAX = 100;
const MAX_SESSION_SECONDS = 60 * 60 * 24 * 30;
const ROW_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/;

// What the app may do with each table. Anything not listed is refused.
const TABLES = {
  products: { idKey: "PRODUCTS_TABLE_ID", create: true, update: true },
  sales: { idKey: "SALES_TABLE_ID", create: true, update: true }, // discount campaigns
  shop_sales: { idKey: "SHOP_SALES_TABLE_ID", create: true, update: true },
  orders: {
    idKey: "ORDERS_TABLE_ID",
    create: false, // customers create orders on the website
    update: true,
    columns: [
      "status",
      "paymentStatus",
      "returnStatus",
      "advanceAmount",
      "courier",
      "trackingNumber",
      "cancelReason",
      "adminNotes",
      "advanceReceivedAt",
      "confirmedAt",
      "dispatchedAt",
      "deliveredAt",
    ],
  },
};

const REQUIRED_SETTINGS = [
  "APPWRITE_ENDPOINT",
  "APPWRITE_PROJECT_ID",
  "APPWRITE_API_KEY",
  "APPWRITE_DATABASE_ID",
  "PRODUCTS_TABLE_ID",
  "SALES_TABLE_ID",
  "ORDERS_TABLE_ID",
  "SHOP_SALES_TABLE_ID",
  "APPWRITE_BUCKET_ID",
];

const env = process.env;

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

class HttpError extends Error {
  constructor(status, type, message) {
    super(message);
    this.status = status;
    this.type = type;
  }
}

const ok = (body, status = 200, headers = {}) => ({ status, body, headers });

function send(res, { status, body, headers = {} }) {
  res.setHeader("Cache-Control", "no-store");
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  res.status(status).json(body);
}

function sendBinary(res, { body, contentType }) {
  res.setHeader("Cache-Control", "private, max-age=86400");
  res.setHeader("Content-Type", contentType || "application/octet-stream");
  res.status(200).send(Buffer.from(body));
}

function sendError(res, error) {
  if (error instanceof HttpError) {
    return send(res, ok({ error: { code: error.status, type: error.type, message: error.message } }, error.status));
  }
  // Appwrite 4xx answers pass through; everything else becomes a 502
  const code = Number(error?.code);
  if (code >= 400 && code < 500) {
    const message = error.message ?? "The request was refused.";
    return send(res, ok({ error: { code, type: error.type ?? "appwrite_error", message } }, code));
  }
  console.error("Gateway error:", error);
  return send(res, ok({ error: { code: 502, type: "bad_gateway", message: "Could not reach the server." } }, 502));
}

function checkSettings() {
  const missing = REQUIRED_SETTINGS.filter((key) => !env[key]);
  if (missing.length) {
    console.error(`Missing Vercel environment variables: ${missing.join(", ")}`);
    throw new HttpError(500, "server_misconfigured", "The server is not set up yet.");
  }
}

/** Blocks requests made from other websites. */
function checkOrigin(req, selfOrigin) {
  if (req.method === "GET") return;
  const origin = req.headers.origin;
  if (origin && origin !== selfOrigin) throw new HttpError(403, "bad_origin", "Request refused.");
}

function readBody(req, max = MAX_BODY) {
  if (Number(req.headers["content-length"] ?? 0) > max) {
    throw new HttpError(413, "too_large", "That request is too large.");
  }
  const { body } = req;
  if (body && typeof body === "object") return body; // Vercel parses JSON bodies for us
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      /* falls through */
    }
  }
  throw new HttpError(400, "bad_request", "The request was not valid.");
}

function readCookie(req, name) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

// Secure is skipped on plain http, so "vercel dev" on your own computer still works.
const cookieHeader = (value, secure, maxAge) =>
  `${COOKIE}=${encodeURIComponent(value)}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${
    secure ? "; Secure" : ""
  }`;

/* ------------------------------------------------------------------ */
/* Appwrite clients                                                    */
/* ------------------------------------------------------------------ */

const baseClient = () => new Client().setEndpoint(env.APPWRITE_ENDPOINT).setProject(env.APPWRITE_PROJECT_ID);

/** Only used to create a session at login. */
const keyClient = () => baseClient().setKey(env.APPWRITE_API_KEY);

/** Acts as the logged-in admin, so Appwrite's permissions apply. */
function sessionClient(req) {
  const secret = readCookie(req, COOKIE);
  if (!secret) throw new HttpError(401, "no_session", "Please log in.");
  return baseClient().setSession(secret);
}

/* ------------------------------------------------------------------ */
/* Login, logout, who am I                                             */
/* ------------------------------------------------------------------ */

const publicUser = (user) => ({ id: user.$id, name: user.name, email: user.email, labels: user.labels ?? [] });
const isAllowed = (user) => user.labels?.some((label) => ALLOWED_LABELS.includes(label));

async function login(req, secure) {
  const { email, password } = readBody(req);
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    throw new HttpError(400, "bad_request", "Enter your email and password.");
  }

  let session;
  try {
    session = await new Account(keyClient()).createEmailPasswordSession({ email, password });
  } catch (error) {
    if (error?.code === 400 || error?.code === 401) {
      throw new HttpError(401, "invalid_credentials", "Wrong email or password.");
    }
    throw error;
  }
  if (!session.secret) {
    console.error("Login worked but Appwrite returned no session secret. Check the API key scopes.");
    throw new HttpError(500, "server_misconfigured", "Login is not set up correctly.");
  }

  const account = new Account(baseClient().setSession(session.secret));
  const user = await account.get();
  if (!isAllowed(user)) {
    await account.deleteSession({ sessionId: "current" }).catch(() => {});
    throw new HttpError(403, "not_allowed", "This account cannot use the admin app.");
  }

  const left = Math.floor((Date.parse(session.expire) - Date.now()) / 1000);
  const maxAge = Math.min(MAX_SESSION_SECONDS, Math.max(60, left || MAX_SESSION_SECONDS));
  return ok({ user: publicUser(user) }, 200, { "Set-Cookie": cookieHeader(session.secret, secure, maxAge) });
}

async function me(req) {
  const user = await new Account(sessionClient(req)).get();
  if (!isAllowed(user)) throw new HttpError(403, "not_allowed", "This account cannot use the admin app.");
  return ok({ user: publicUser(user) });
}

async function logout(req, secure) {
  if (readCookie(req, COOKIE)) {
    try {
      await new Account(sessionClient(req)).deleteSession({ sessionId: "current" });
    } catch (error) {
      const code = Number(error?.code);
      if (!(code >= 400 && code < 500)) throw error; // an already ended session is fine
    }
  }
  return ok({ ok: true }, 200, { "Set-Cookie": cookieHeader("", secure, 0) });
}

/* ------------------------------------------------------------------ */
/* Table rows                                                          */
/* ------------------------------------------------------------------ */

function tableConfig(name) {
  if (!Object.hasOwn(TABLES, name)) throw new HttpError(404, "not_found", "Not found.");
  return TABLES[name];
}

function checkRowId(id) {
  if (typeof id !== "string" || !ROW_ID.test(id)) throw new HttpError(400, "bad_request", "Invalid id.");
}

function checkData(data, allowed) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new HttpError(400, "bad_request", "Invalid data.");
  }
  for (const key of Object.keys(data)) {
    if (key.startsWith("$")) throw new HttpError(400, "column_not_allowed", "That column cannot be set.");
    if (allowed && !allowed.includes(key)) {
      throw new HttpError(400, "column_not_allowed", `The app may not change "${key}".`);
    }
  }
}

/** Rows changed at or after `since`, oldest first, one page at a time. */
async function pullRows(tables, ids, url) {
  const since = url.searchParams.get("since") || "1970-01-01T00:00:00.000Z";
  if (Number.isNaN(Date.parse(since))) throw new HttpError(400, "bad_request", "Invalid date.");

  const limit = Math.min(PAGE_MAX, Math.max(1, Number(url.searchParams.get("limit")) || PAGE_MAX));
  const cursor = url.searchParams.get("cursor");
  if (cursor) checkRowId(cursor);

  const queries = [Query.greaterThanEqual("$updatedAt", since), Query.orderAsc("$updatedAt"), Query.limit(limit)];
  if (cursor) queries.push(Query.cursorAfter(cursor));

  const result = await tables.listRows({ ...ids, queries });
  return ok({ rows: result.rows });
}

async function tableRoute(req, url, parts) {
  const [, name, , rowId] = parts; // ["tables", name, "rows", rowId?]
  const config = tableConfig(name);
  const tables = new TablesDB(sessionClient(req));
  const ids = { databaseId: env.APPWRITE_DATABASE_ID, tableId: env[config.idKey] };
  const { method } = req;

  if (!rowId && method === "GET") return pullRows(tables, ids, url);

  if (!rowId && method === "POST") {
    if (!config.create) throw new HttpError(405, "not_allowed", "Rows cannot be created here from the app.");
    const { id, data } = readBody(req);
    checkRowId(id);
    checkData(data);
    await tables.createRow({ ...ids, rowId: id, data });
    return ok({ ok: true }, 201);
  }

  if (rowId) checkRowId(rowId);

  if (rowId && method === "GET") {
    return ok({ row: await tables.getRow({ ...ids, rowId }) });
  }

  if (rowId && method === "PATCH") {
    if (!config.update) throw new HttpError(405, "not_allowed", "Rows cannot be changed here from the app.");
    const { data } = readBody(req);
    checkData(data, config.columns);
    await tables.updateRow({ ...ids, rowId, data });
    return ok({ ok: true });
  }

  throw new HttpError(404, "not_found", "Not found.");
}

async function fileRoute(req, parts) {
  const storage = new Storage(sessionClient(req));
  const bucketId = env.APPWRITE_BUCKET_ID;
  const fileId = parts[1];

  if (req.method === "POST" && !fileId) {
    const { id, name, mime, data } = readBody(req, MAX_UPLOAD * 2);
    checkRowId(id);
    if (typeof name !== "string" || name.length > 120 || !/^image\/(jpeg|png|webp)$/.test(mime)) {
      throw new HttpError(400, "bad_request", "Invalid image.");
    }
    if (typeof data !== "string") throw new HttpError(400, "bad_request", "Invalid image data.");
    const buffer = Buffer.from(data, "base64");
    if (!buffer.length || buffer.length > MAX_UPLOAD) {
      throw new HttpError(413, "too_large", "The image is too large.");
    }
    await storage.createFile({
      bucketId,
      fileId: id,
      file: InputFile.fromBuffer(buffer, name),
    });
    return ok({ ok: true }, 201);
  }

  if (req.method === "GET" && fileId) {
    checkRowId(fileId);
    const metadata = await storage.getFile({ bucketId, fileId });
    const body = await storage.getFileView({ bucketId, fileId });
    return { binary: true, body, contentType: metadata.mimeType };
  }

  throw new HttpError(404, "not_found", "Not found.");
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, "http://localhost");
    const proto = String(req.headers["x-forwarded-proto"] ?? "http").split(",")[0].trim();
    const secure = proto === "https";

    if (!url.pathname.startsWith("/api/")) throw new HttpError(404, "not_found", "Not found.");
    checkSettings();
    checkOrigin(req, `${proto}://${req.headers.host}`);

    const parts = url.pathname.split("/").filter(Boolean).slice(1); // drop "api"
    const [first] = parts;
    const { method } = req;

    let result;
    if (first === "login" && method === "POST") result = await login(req, secure);
    else if (first === "logout" && method === "POST") result = await logout(req, secure);
    else if (first === "me" && method === "GET") result = await me(req);
    else if (first === "tables" && parts[2] === "rows" && parts.length <= 4) result = await tableRoute(req, url, parts);
    else if (first === "files" && parts.length <= 2) result = await fileRoute(req, parts);
    else throw new HttpError(404, "not_found", "Not found.");

    if (result.binary) sendBinary(res, result);
    else send(res, result);
  } catch (error) {
    sendError(res, error);
  }
}