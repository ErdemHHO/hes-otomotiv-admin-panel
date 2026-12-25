import React, { Suspense, useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  FiGrid, FiHome, FiLayers, FiTruck, FiPackage,
  FiShoppingBag, FiShoppingCart, FiUsers, FiLogOut, FiMenu, FiX, FiBookmark,
} from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { useNewOrderCount } from "../../hooks/useNewOrderCount";
import ErrorBoundary from "../ui/ErrorBoundary";
import AssistantWidget from "../assistant/AssistantWidget";

const NAV_GROUPS = [
  {
    label: "Genel",
    items: [{ to: "/", label: "Anasayfa", icon: FiHome, end: true }],
  },
  {
    label: "Katalog",
    items: [
      { to: "/urunler", label: "Ürünler", icon: FiPackage },
      { to: "/kategoriler", label: "Kategoriler", icon: FiGrid },
      { to: "/markalar", label: "Markalar", icon: FiBookmark },
      { to: "/seriler", label: "Seriler", icon: FiLayers },
      { to: "/arabalar", label: "Arabalar", icon: FiTruck },
    ],
  },
  {
    label: "Satış kanalları",
    items: [
      { to: "/pazaryerleri", label: "Pazaryerleri", icon: FiShoppingBag },
      { to: "/pazaryeri-satislari", label: "Pazaryeri satışları", icon: FiShoppingCart, badge: "newOrders" },
    ],
  },
  {
    label: "Yönetim",
    items: [{ to: "/adminler", label: "Adminler", icon: FiUsers }],
  },
];

const PAGE_TITLES = Object.fromEntries(
  NAV_GROUPS.flatMap((g) => g.items).map((i) => [i.to, i.label])
);

function AppLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, profile, fullName, signOut } = useAuth();
  const badges = { newOrders: useNewOrderCount(isAuthenticated) };

  // Sayfa değişince mobil menüyü kapat
  useEffect(() => setOpen(false), [location.pathname]);

  // Escape ile mobil menüyü kapat
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!isAuthenticated) {
    return <Navigate to="/signin" replace />;
  }

  const initials = fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const logout = () => {
    signOut();
    navigate("/signin");
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">İçeriğe geç</a>

      <aside className={`app-sidebar ${open ? "is-open" : ""}`} aria-label="Ana menü">
        <div className="sidebar-brand">
          <img src="/images/HES-OTOMOTIV-LOGO.png" alt="HES Otomotiv" height="38" />
          <button
            type="button"
            className="icon-btn d-lg-none ms-auto"
            onClick={() => setOpen(false)}
            aria-label="Menüyü kapat"
          >
            <FiX size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="nav-group">
              <div className="nav-group-label">{group.label}</div>
              {group.items.map(({ to, label, icon: Icon, end, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                  {badges[badge] > 0 && <span className="seg-count ms-auto" aria-label={`${badges[badge]} yeni sipariş`}>{badges[badge]}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="avatar" aria-hidden="true">{initials || "A"}</span>
            <div className="user-meta">
              <strong>{fullName || "Admin"}</strong>
              <span>{profile.result?.isSuperAdmin ? "Süper Admin" : "Admin"}</span>
            </div>
          </div>
          <button type="button" className="side-link logout" onClick={logout}>
            <FiLogOut size={18} aria-hidden="true" />
            <span>Çıkış Yap</span>
          </button>
        </div>
      </aside>

      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}

      <div className="app-main">
        <header className="app-topbar">
          <button
            type="button"
            className="icon-btn d-lg-none"
            onClick={() => setOpen(true)}
            aria-label="Menüyü aç"
            aria-expanded={open}
          >
            <FiMenu size={20} />
          </button>
          <h1 className="topbar-title">{PAGE_TITLES[location.pathname] || PAGE_TITLES[`/${location.pathname.split("/")[1]}`] || "Panel"}</h1>
          <div className="topbar-user d-none d-sm-flex">
            <span className="avatar sm" aria-hidden="true">{initials || "A"}</span>
            <span>{fullName}</span>
          </div>
        </header>

        <div id="main-content" className="app-content" tabIndex={-1}>
          <ErrorBoundary key={location.pathname}>
            <Suspense fallback={<div className="route-loading" role="status">Sayfa yükleniyor…</div>}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </div>
      </div>

      <AssistantWidget storageKey={`assistant:${profile.token.slice(-16)}`} />
    </div>
  );
}

export default AppLayout;

