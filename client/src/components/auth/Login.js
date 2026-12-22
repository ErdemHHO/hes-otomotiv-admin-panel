import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { FiMail, FiLock } from "react-icons/fi";

import { useAuth } from "../../context/AuthContext";

function Login() {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);

  const { signIn } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await signIn(formData);
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(error.message);
      setBusy(false);
    }
  };

  const handleChange = ({ target: { name, value } }) =>
    setFormData((prev) => ({ ...prev, [name]: value }));

  return (
    <form className="auth-card" onSubmit={handleSubmit} noValidate>
      <img
        src="/images/HES-OTOMOTIV-LOGO1.png"
        alt="HES Otomotiv"
        className="auth-logo"
      />
      <h1 className="auth-title">Yönetim Paneli</h1>
      <p className="auth-sub">Devam etmek için hesabınızla giriş yapın.</p>

      <label className="field" htmlFor="login-email">
        <span>E-Posta</span>
        <div className="field-input">
          <FiMail aria-hidden="true" />
          <input
            id="login-email"
            type="email"
            name="email"
            autoComplete="username"
            placeholder="ornek@hes-otomotiv.com"
            value={formData.email}
            onChange={handleChange}
            required
          />
        </div>
      </label>

      <label className="field" htmlFor="login-password">
        <span>Şifre</span>
        <div className="field-input">
          <FiLock aria-hidden="true" />
          <input
            id="login-password"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={formData.password}
            onChange={handleChange}
            required
          />
        </div>
      </label>

      <button
        className="btn btn-primary w-100 mt-2"
        type="submit"
        disabled={busy || !formData.email || !formData.password}
      >
        {busy ? "Giriş yapılıyor…" : "Giriş Yap"}
      </button>
    </form>
  );
}

export default Login;
