import { useEffect, useState } from "react";
import { createUser, listUsers } from "../auth/authApi";
import type { NewUser, UserPage } from "../auth/authApi";

const emptyForm: NewUser = { display_name: "", email: "", password: "", role: "operator" };

export default function UsersPage() {
  const [form, setForm] = useState<NewUser>(emptyForm);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [listing, setListing] = useState<{ data: UserPage | null; loading: boolean; error: string }>({ data: null, loading: true, error: "" });
  useEffect(() => {
    const controller = new AbortController();
    setListing({ data: null, loading: true, error: "" });
    void listUsers(offset, controller.signal).then((data) => {
      if (!controller.signal.aborted) setListing({ data, loading: false, error: "" });
    }).catch((failure) => {
      if (!controller.signal.aborted) setListing({ data: null, loading: false,
        error: failure instanceof Error ? failure.message : "Không tải được danh sách tài khoản." });
    });
    return () => controller.abort();
  }, [offset, revision]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(""); setNotice("");
    if (form.password !== confirmation) { setError("Mật khẩu xác nhận chưa khớp."); return; }
    setBusy(true);
    try {
      const created = await createUser({ ...form, display_name: form.display_name.trim(), email: form.email.trim() });
      setNotice(`Đã tạo tài khoản ${created.email}.`);
      setForm(emptyForm); setConfirmation(""); setOffset(0); setRevision((value) => value + 1);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Không tạo được tài khoản."); }
    finally { setBusy(false); }
  };
  const data = listing.data;
  return <>
    <section className="page-heading"><div><div className="eyebrow">HỆ THỐNG / TÀI KHOẢN</div><h1>Quản lý tài khoản</h1><p>Cấp tài khoản truy cập cho quản trị viên và người vận hành.</p></div></section>
    <div className="users-layout">
      <section className="panel users-create-panel"><h2>Tạo tài khoản</h2>
        <form className="account-form" onSubmit={(event) => void submit(event)}>
          <label>Tên hiển thị<input required maxLength={100} value={form.display_name} onChange={(event) => setForm({ ...form, display_name: event.target.value })} /></label>
          <label>Email<input type="email" autoComplete="off" required maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
          <label>Mật khẩu<input type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /><small>Từ 10 đến 128 ký tự.</small></label>
          <label>Xác nhận mật khẩu<input type="password" autoComplete="new-password" required maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
          <label>Quyền<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as NewUser["role"] })}><option value="operator">Operator — người vận hành</option><option value="admin">Admin — quản trị viên</option></select></label>
          {error && <div className="notice notice-error" role="alert">{error}</div>}
          {notice && <div className="notice notice-info" role="status">{notice}</div>}
          <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Đang tạo…" : "Tạo tài khoản"}</button>
        </form>
      </section>
      <section className="panel users-list-panel" aria-label="Danh sách tài khoản">
        <div className="panel-heading"><h2>Danh sách tài khoản{data ? ` · ${data.total}` : ""}</h2><button className="button button-secondary" disabled={listing.loading} onClick={() => setRevision((value) => value + 1)}>Làm mới danh sách</button></div>
        {listing.error && <div className="notice notice-error" role="alert">{listing.error}</div>}
        {listing.loading ? <p className="detail-empty" role="status">Đang tải tài khoản…</p> : data && <>
          <div className="event-table-wrap"><table className="event-table users-table"><thead><tr><th>Tên</th><th>Email</th><th>Quyền</th><th>Ngày tạo</th></tr></thead><tbody>
            {data.items.map((user) => <tr key={user.id}><td>{user.display_name}</td><td>{user.email}</td><td><span className={`event-badge ${user.role === "admin" ? "warning" : "neutral"}`}>{user.role === "admin" ? "Admin" : "Operator"}</span></td><td>{new Date(user.created_at).toLocaleDateString("vi-VN")}</td></tr>)}
          </tbody></table></div>
          <div className="history-pagination"><span>{data.total ? data.offset + 1 : 0}–{Math.min(data.offset + data.limit, data.total)} / {data.total}</span>
            <button className="button button-secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - data.limit))}>Trang trước</button>
            <button className="button button-secondary" disabled={offset + data.limit >= data.total} onClick={() => setOffset(offset + data.limit)}>Trang sau</button>
          </div>
        </>}
      </section>
    </div>
  </>;
}
