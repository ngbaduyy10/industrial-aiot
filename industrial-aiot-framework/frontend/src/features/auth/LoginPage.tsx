import { Activity, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { useAuth } from "./AuthProvider";

export default function LoginPage() {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try { await auth.login(email, password); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Đăng nhập thất bại."); }
    finally { setBusy(false); }
  };
  return <main className="auth-screen">
    <section className="auth-card" aria-labelledby="login-title">
      <div className="auth-brand"><Activity size={24} /><span>INDUSTRIAL AIoT</span></div>
      <div className="auth-symbol"><LockKeyhole size={28} /></div>
      <h1 id="login-title">Đăng nhập hệ thống</h1>
      <p>Giám sát camera, theo dõi cảnh báo và dữ liệu vận hành.</p>
      <form onSubmit={(event) => void submit(event)} className="account-form">
        <label>Email<input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Mật khẩu<input type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        {error && <div className="notice notice-error" role="alert">{error}</div>}
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button>
      </form>
      <p className="auth-hint">Tài khoản được cấp bởi quản trị viên.</p>
    </section>
  </main>;
}
