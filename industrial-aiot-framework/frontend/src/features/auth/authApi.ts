import { apiJson, apiRequest } from "../../shared/api/http";

export interface User {
  id: string;
  display_name: string;
  email: string;
  role: "admin" | "operator";
  is_active: boolean;
  created_at: string;
}
export interface UserPage { items: User[]; total: number; limit: number; offset: number; }
export interface NewUser { display_name: string; email: string; password: string; role: User["role"]; }

function parseUser(value: unknown): User {
  if (!value || typeof value !== "object") throw new Error("Dữ liệu tài khoản không hợp lệ.");
  const user = value as Record<string, unknown>;
  if (typeof user.id !== "string" || typeof user.display_name !== "string" || typeof user.email !== "string"
    || !["admin", "operator"].includes(String(user.role)) || typeof user.created_at !== "string"
    || typeof user.is_active !== "boolean") throw new Error("Dữ liệu tài khoản không hợp lệ.");
  return user as unknown as User;
}
export async function getCurrentUser(signal?: AbortSignal) { return parseUser(await apiJson("/auth/me", { signal })); }
export async function loginUser(email: string, password: string) {
  return parseUser(await apiJson("/auth/login", { method: "POST", body: { email, password }, auth: false }));
}
export async function logoutUser() {
  await apiRequest("/auth/logout", async () => undefined, { method: "POST" });
}
export async function listUsers(offset = 0, signal?: AbortSignal): Promise<UserPage> {
  const page = await apiJson<UserPage>(`/users?limit=20&offset=${offset}`, { signal });
  if (!Array.isArray(page.items) || !Number.isInteger(page.total) || page.total < 0) throw new Error("Danh sách tài khoản không hợp lệ.");
  return { ...page, items: page.items.map(parseUser) };
}
export async function createUser(data: NewUser) {
  return parseUser(await apiJson("/users", { method: "POST", body: data }));
}
