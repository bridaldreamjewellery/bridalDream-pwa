import { account } from "./appwrite";
import { db } from "./db";
import { gatewayAuth, USE_GATEWAY } from "./gateway";

const USER_KEY = "auth:user";

export async function getCachedUser() {
  return (await db.meta.get(USER_KEY))?.value ?? null;
}

async function cacheUser(user) {
  if (user) await db.meta.put({ key: USER_KEY, value: user });
  else await db.meta.delete(USER_KEY);
}

function publicUser(user) {
  return {
    id: user.id ?? user.$id,
    name: user.name,
    email: user.email,
    labels: user.labels ?? [],
  };
}

export async function login(email, password) {
  let user;
  if (USE_GATEWAY) {
    user = await gatewayAuth.login(email, password);
  } else {
    await account.createEmailPasswordSession({ email, password });
    user = await account.get();
  }
  if (!user.labels?.includes("admin")) {
    if (!USE_GATEWAY) {
      await account.deleteSession({ sessionId: "current" }).catch(() => {});
    }
    throw new Error("This account cannot use the admin app.");
  }
  const value = publicUser(user);
  await cacheUser(value);
  return value;
}

export async function checkSession() {
  if (!navigator.onLine) return getCachedUser();
  try {
    const user = USE_GATEWAY ? await gatewayAuth.me() : await account.get();
    if (!user.labels?.includes("admin")) {
      if (!USE_GATEWAY) {
        await account.deleteSession({ sessionId: "current" }).catch(() => {});
      }
      await cacheUser(null);
      return null;
    }
    const value = publicUser(user);
    await cacheUser(value);
    return value;
  } catch (error) {
    const status = error?.status ?? error?.code;
    if (status === 401 || status === 403) {
      await cacheUser(null);
      return null;
    }
    const cached = await getCachedUser();
    if (cached) return cached;
    throw error;
  }
}

export async function logout() {
  const waiting = await db.outbox.where("status").equals("pending").count();
  if (waiting) throw new Error("Wait for the pending changes to finish before logging out.");
  if (USE_GATEWAY) await gatewayAuth.logout();
  else await account.deleteSession({ sessionId: "current" });
  await cacheUser(null);
}
