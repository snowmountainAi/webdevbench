import { apiRequest } from "./queryClient";

export async function loginUser(credentials: { username: string; password: string }) {
  const res = await apiRequest("POST", "/api/login", credentials);
  return res.json();
}

export async function logoutUser() {
  await apiRequest("POST", "/api/logout");
}

export async function fetchCurrentUser() {
  const res = await fetch("/api/user", { credentials: "include" });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error("Failed to fetch user");
  return res.json();
}
