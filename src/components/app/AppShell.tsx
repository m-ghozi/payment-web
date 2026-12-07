import { useEffect, useMemo, useState, type ComponentType } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Info,
  Search,
  Settings,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "../Logo";
import { Avatar, Modal, Spinner } from "../ui";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { api } from "../../lib/api";
import { cx, firstName, relativeTime } from "../../lib/format";
import type { AppNotification } from "../../lib/types";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Ruang kerja",
    items: [
      { to: "/app", label: "Ringkasan", icon: LayoutDashboard, end: true },
      { to: "/app/transaksi", label: "Transaksi", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Penagihan",
    items: [
      { to: "/app/invoice", label: "Invoice", icon: FileText },
    ],
  },
  {
    label: "Wawasan",
    items: [
      { to: "/app/analitik", label: "Analitik", icon: BarChart3 },
    ],
  },
  {
    label: "Akun",
    items: [
      { to: "/app/notifikasi", label: "Notifikasi", icon: Bell },
      { to: "/app/pengaturan", label: "Pengaturan", icon: Settings },
      { to: "/app/bantuan", label: "Bantuan", icon: CircleHelp },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

const TITLES: Record<string, string> = {
  "/app": "Ringkasan",
  "/app/transaksi": "Transaksi",
  "/app/invoice": "Invoice",
  "/app/invoice/baru": "Invoice baru",
  "/app/analitik": "Analitik",
  "/app/notifikasi": "Notifikasi",
  "/app/pengaturan": "Pengaturan",
  "/app/bantuan": "Bantuan",
};

const NOTIF_ICON: Record<string, ComponentType<{ size?: number }>> = {
  success: CheckCircle2,
  warning: AlertTriangle,
  info: Info,
  security: ShieldCheck,
};

function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: api.notifications.list,
  });
  const readOne = useMutation({
    mutationFn: (id: string) => api.notifications.read(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
  const readAll = useMutation({
    mutationFn: api.notifications.readAll,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      toast.success("Semua notifikasi ditandai dibaca");
    },
  });

  function open(item: AppNotification) {
    if (!item.read) readOne.mutate(item.id);
    onClose();
    navigate(item.href);
  }

  return (
    <div className="popover notifications-panel" role="dialog" aria-label="Notifikasi">
      <header className="popover__header">
        <div>
          <strong>Notifikasi</strong>
          <span>{data?.unread ?? 0} belum dibaca</span>
        </div>
        {Boolean(data?.unread) && (
          <button
            type="button"
            onClick={() => readAll.mutate()}
            disabled={readAll.isPending}
          >
            Tandai dibaca
          </button>
        )}
      </header>
      <div className="notifications-panel__list">
        {!data ? (
          <div className="popover__loading">
            <Spinner /> Memuat notifikasi…
          </div>
        ) : data.items.length === 0 ? (
          <p className="popover__empty">Belum ada notifikasi.</p>
        ) : (
          data.items.slice(0, 6).map((item) => {
            const Icon = NOTIF_ICON[item.type] || Bell;
            return (
              <button
                type="button"
                className={cx("notification-row", !item.read && "is-unread")}
                key={item.id}
                onClick={() => open(item)}
              >
                <span className={`notification-row__icon notification-row__icon--${item.type}`}>
                  <Icon size={16} />
                </span>
                <span className="notification-row__body">
                  <strong>{item.title}</strong>
                  <span>{item.body}</span>
                  <small>{relativeTime(item.createdAt)}</small>
                </span>
              </button>
            );
          })
        )}
      </div>
      <Link to="/app/notifikasi" className="popover__footer" onClick={onClose}>
        Lihat semua notifikasi <ChevronRight size={15} />
      </Link>
    </div>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data: notificationData } = useQuery({
    queryKey: ["notifications"],
    queryFn: api.notifications.list,
    refetchInterval: 60_000,
  });

  const pageTitle = useMemo(
    () => TITLES[location.pathname] || "Ruang kerja",
    [location.pathname],
  );

  useEffect(() => {
    setSidebarOpen(false);
    setNotificationsOpen(false);
    setUserOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setNotificationsOpen(false);
        setUserOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const results = ALL_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  async function handleLogout() {
    try {
      await logout();
      toast.info("Anda telah keluar", "Sampai jumpa lagi!");
      navigate("/");
    } catch {
      toast.error("Gagal keluar", "Coba lagi sebentar.");
    }
  }

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          className="app-sidebar__backdrop"
          type="button"
          aria-label="Tutup menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={cx("app-sidebar", sidebarOpen && "is-open")}>
        <div className="app-sidebar__top">
          <Logo to="/app" inverse />
          <button
            className="app-sidebar__close"
            type="button"
            aria-label="Tutup menu"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <Link className="workspace-switch" to="/app/pengaturan">
          <Avatar name={user?.company || "Sagara"} color="#9ad6c2" />
          <span>
            <strong>{firstName(user?.company || "Ruang kerja")}</strong>
            <small>Akun bisnis</small>
          </span>
          <ChevronRight size={15} />
        </Link>

        <nav className="app-sidebar__nav" aria-label="Navigasi aplikasi">
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="nav-group__label">{group.label}</span>
              {group.items.map((item) => {
                const Icon = item.icon as LucideIcon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cx("nav-item", isActive && "is-active")
                    }
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {item.to === "/app/notifikasi" &&
                      Boolean(notificationData?.unread) && (
                        <i className="nav-item__count">{notificationData?.unread}</i>
                      )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="app-sidebar__bottom">
          <div className="sidebar-help">
            <span className="sidebar-help__icon">
              <LifeBuoy size={18} />
            </span>
            <div>
              <strong>Butuh bantuan?</strong>
              <span>Tim kami siap membantu.</span>
            </div>
            <Link to="/app/bantuan" aria-label="Buka bantuan">
              <ChevronRight size={16} />
            </Link>
          </div>
          <div className="sidebar-user">
            <Avatar name={user?.name || "Pengguna"} color={user?.avatarColor} />
            <div>
              <strong>{user?.name || "Pengguna"}</strong>
              <span>{user?.email}</span>
            </div>
            <button type="button" onClick={handleLogout} aria-label="Keluar">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="app-topbar__left">
            <button
              className="app-topbar__menu"
              type="button"
              aria-label="Buka menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu />
            </button>
            <div className="breadcrumb">
              <span>Ruang kerja</span>
              <ChevronRight size={13} />
              <strong>{pageTitle}</strong>
            </div>
          </div>
          <div className="app-topbar__right">
            <button
              className="app-search-trigger"
              type="button"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={16} />
              <span>Cari apa saja…</span>
              <kbd>⌘ K</kbd>
            </button>
            <div className="popover-anchor">
              <button
                className={cx("icon-btn", notificationsOpen && "is-active")}
                type="button"
                aria-label="Notifikasi"
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((open) => !open);
                  setUserOpen(false);
                }}
              >
                <Bell />
                {Boolean(notificationData?.unread) && (
                  <i className="icon-btn__dot" />
                )}
              </button>
              {notificationsOpen && (
                <NotificationsPanel onClose={() => setNotificationsOpen(false)} />
              )}
            </div>
            <Link className="icon-btn app-topbar__help" to="/app/bantuan" aria-label="Bantuan">
              <CircleHelp />
            </Link>
            <div className="popover-anchor">
              <button
                className="topbar-avatar"
                type="button"
                aria-label="Menu akun"
                aria-expanded={userOpen}
                onClick={() => {
                  setUserOpen((open) => !open);
                  setNotificationsOpen(false);
                }}
              >
                <Avatar name={user?.name || "Pengguna"} color={user?.avatarColor} size="sm" />
              </button>
              {userOpen && (
                <div className="popover user-menu" role="dialog" aria-label="Menu akun">
                  <div className="user-menu__head">
                    <strong>{user?.name}</strong>
                    <span>{user?.email}</span>
                  </div>
                  <Link to="/app/pengaturan">
                    <Settings size={16} /> Pengaturan akun
                  </Link>
                  <Link to="/app/bantuan">
                    <CircleHelp size={16} /> Pusat bantuan
                  </Link>
                  <button type="button" onClick={handleLogout}>
                    <LogOut size={16} /> Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        {(notificationsOpen || userOpen) && (
          <button
            className="popover-dismiss"
            type="button"
            aria-label="Tutup menu"
            onClick={() => {
              setNotificationsOpen(false);
              setUserOpen(false);
            }}
          />
        )}
        <main className="app-content" id="main-content">
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>© {new Date().getFullYear()} Sagara</span>
          <span>Dibuat untuk bisnis yang bergerak.</span>
        </footer>
      </div>

      <Modal
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          setSearch("");
        }}
        title="Cari di Sagara"
        description="Ketik untuk menemukan halaman atau fitur."
      >
        <div className="command-search">
          <input
            className="input"
            autoFocus
            placeholder="Contoh: transaksi, invoice…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && results[0]) {
                navigate(results[0].to);
                setSearchOpen(false);
                setSearch("");
              }
            }}
          />
          <div className="command-results">
            {results.length === 0 && (
              <p className="command-empty">Tidak ada halaman yang cocok.</p>
            )}
            {results.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    setSearchOpen(false);
                    setSearch("");
                  }}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                  <ChevronRight size={15} />
                </button>
              );
            })}
          </div>
        </div>
      </Modal>
    </div>
  );
}
