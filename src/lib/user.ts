export function getUserId(): string {
  if (typeof window === "undefined") return "null"; // server-side safety

  let uid = localStorage.getItem("uid");
  if (!uid) {
    // fallback if crypto.randomUUID is not available
    if (crypto?.randomUUID) {
      uid = crypto.randomUUID();
    } else {
      uid =
        Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
    }
    localStorage.setItem("uid", uid);
  }
  return uid;
}
