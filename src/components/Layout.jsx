import { useLayoutEffect, useRef, useState } from "react";
import {
  ClipboardList,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import SyncBar from "./SyncBar";

const links = [
  { to: "/", label: "Today", end: true, Icon: LayoutDashboard },
  { to: "/products", label: "Products", Icon: Package },
  { to: "/sales", label: "Sales", Icon: Receipt },
  { to: "/orders", label: "Orders", Icon: ClipboardList },
  { to: "/settings", label: "Settings", Icon: Settings },
];

const SLIDE_PX = 40; // how far a page slides in or out
const SWIPE_DISTANCE = 70; // minimum finger movement to count as a swipe
const EDGE = 24; // touches this close to the screen edge are left to Android's back gesture

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isLargeScreen = () => window.matchMedia("(min-width: 1024px)").matches;

/** True when the touch started inside a row that scrolls sideways (filter chips). */
function inHorizontalScroller(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const { overflowX } = getComputedStyle(n);
    if ((overflowX === "auto" || overflowX === "scroll") && n.scrollWidth > n.clientWidth) return true;
  }
  return false;
}

function usePosition() {
  const { pathname: raw } = useLocation();
  const pathname = raw.replace(/\/+$/, "") || "/";
  // "active": the section we are in (Sales stays active on /sales/new)
  const active = links.findIndex((l) =>
    l.end ? pathname === l.to : pathname === l.to || pathname.startsWith(`${l.to}/`)
  );
  // "exact": we are on the main page of a section (the only pages you can swipe between)
  const exact = links.findIndex((l) => l.to === pathname);
  return { pathname, active, exact };
}

function SideLink({ link, active, collapsed }) {
  return (
    <Link
      to={link.to}
      title={collapsed ? link.label : undefined}
      aria-current={active ? "page" : undefined}
      className={`relative z-10 flex h-12 items-center gap-3 px-[18px] text-sm transition-colors ${
        active ? "font-semibold text-accent" : "text-muted hover:text-text"
      }`}
    >
      <link.Icon size={20} className="shrink-0" aria-hidden="true" />
      <span className={`whitespace-nowrap transition-opacity duration-300 ${collapsed ? "opacity-0" : "opacity-100"}`}>
        {link.label}
      </span>
    </Link>
  );
}

function TabLink({ link, active }) {
  return (
    <Link
      to={link.to}
      aria-current={active ? "page" : undefined}
      className={`relative z-10 flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] transition-colors min-[360px]:text-xs ${
        active ? "font-semibold text-accent" : "text-muted hover:text-text"
      }`}
    >
      <link.Icon size={20} aria-hidden="true" />
      <span className="max-w-full truncate">{link.label}</span>
    </Link>
  );
}

export default function Layout() {
  const navigate = useNavigate();
  const { pathname, active, exact } = usePosition();

  // Remembering this choice between launches comes later (local database).
  const [collapsed, setCollapsed] = useState(false);

  const contentRef = useRef(null);
  const last = useRef({ pathname: null, exact: -1 });
  const exitAnimation = useRef(null);
  const touchStart = useRef(null);

  /* ---------- page slide-in after every route change ---------- */
  useLayoutEffect(() => {
    exitAnimation.current?.cancel();
    exitAnimation.current = null;

    const before = last.current;
    last.current = { pathname, exact };

    const el = contentRef.current;
    if (!el || before.pathname === null || before.pathname === pathname || reducedMotion()) return;

    // between two main pages: slide in from the side we are moving towards
    const bothMain = before.exact >= 0 && exact >= 0;
    const from = exact > before.exact ? SLIDE_PX : -SLIDE_PX;
    const frames = bothMain
      ? [
          { opacity: 0, transform: `translateX(${from}px)` },
          { opacity: 1, transform: "translateX(0)" },
        ]
      : [{ opacity: 0 }, { opacity: 1 }];

    el.animate(frames, { duration: 250, easing: "ease-out" });
  }, [pathname, exact]);

  /* ---------- swipe between main pages (small screens only) ---------- */
  function swipeTo(to, direction) {
    const el = contentRef.current;
    if (!el || reducedMotion()) {
      navigate(to);
      return;
    }
    exitAnimation.current?.cancel();
    const animation = el.animate(
      [
        { opacity: 1, transform: "translateX(0)" },
        { opacity: 0, transform: `translateX(${direction * SLIDE_PX}px)` },
      ],
      { duration: 140, easing: "ease-in", fill: "forwards" }
    );
    exitAnimation.current = animation;
    animation.onfinish = () => navigate(to);
  }

  function onTouchStart(e) {
    const t = e.touches[0];
    const blocked =
      e.touches.length > 1 ||
      t.clientX < EDGE ||
      t.clientX > window.innerWidth - EDGE ||
      e.target.closest("input, textarea, select") ||
      inHorizontalScroller(e.target);
    touchStart.current = blocked ? null : { x: t.clientX, y: t.clientY };
  }

  function onTouchEnd(e) {
    const start = touchStart.current;
    touchStart.current = null;
    // Only the five main pages swipe. Forms and detail pages never do, so a
    // slip of the finger cannot throw away a half-finished sale or product.
    if (!start || exact < 0 || isLargeScreen()) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 2) return;

    const target = links[exact + (dx < 0 ? 1 : -1)];
    if (target) swipeTo(target.to, dx < 0 ? -1 : 1);
  }

  return (
    <div
      className={`min-h-dvh transition-[padding] duration-300 ease-out ${
        collapsed ? "lg:pl-20" : "lg:pl-64"
      }`}
    >
      {/* Large screens: side bar that can collapse to icons */}
      <aside
        className={`fixed inset-y-0 left-0 z-20 hidden flex-col overflow-hidden border-r border-border bg-surface transition-[width] duration-300 ease-out lg:flex ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="flex items-center gap-3 px-5 py-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-sm font-semibold text-on-accent">
            BD
          </span>
          <span
            className={`min-w-0 whitespace-nowrap transition-opacity duration-300 ${
              collapsed ? "opacity-0" : "opacity-100"
            }`}
          >
            <span className="block font-semibold leading-tight">Bridal Dream</span>
            <span className="block text-sm leading-tight text-muted">Admin</span>
          </span>
        </div>

        <nav aria-label="Main" className="relative px-3">
          {active >= 0 && (
            <span
              aria-hidden="true"
              className="absolute left-3 right-3 top-0 h-12 rounded-xl bg-accent-soft transition-transform duration-300 ease-out"
              style={{ transform: `translateY(${active * 100}%)` }}
            />
          )}
          <ul>
            {links.map((l, i) => (
              <li key={l.to}>
                <SideLink link={l} active={i === active} collapsed={collapsed} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-auto p-3">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Open side bar" : "Collapse side bar"}
            title={collapsed ? "Open side bar" : undefined}
            className="flex h-12 w-full items-center gap-3 rounded-xl px-[18px] text-sm text-muted transition-colors hover:bg-accent-soft hover:text-text"
          >
            {collapsed ? (
              <PanelLeftOpen size={20} className="shrink-0" aria-hidden="true" />
            ) : (
              <PanelLeftClose size={20} className="shrink-0" aria-hidden="true" />
            )}
            <span
              className={`whitespace-nowrap transition-opacity duration-300 ${
                collapsed ? "opacity-0" : "opacity-100"
              }`}
            >
              Collapse
            </span>
          </button>
        </div>
      </aside>

      <SyncBar />

      {/* extra bottom space so the floating bar never covers content on phones */}
      <main
        ref={contentRef}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="min-h-dvh pb-28 lg:pb-0"
      >
        <Outlet />
      </main>

      {/* Small screens: floating bar, not touching the screen edges */}
      <nav
        aria-label="Main"
        className="fixed inset-x-2 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] min-[360px]:inset-x-4 min-[360px]:bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-md rounded-2xl border border-border bg-bg shadow-soft lg:hidden"
      >
        <div className="relative p-1">
          {active >= 0 && (
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 rounded-xl bg-accent-soft transition-transform duration-300 ease-out"
              style={{
                width: "calc((100% - 0.5rem) / 5)",
                transform: `translateX(${active * 100}%)`,
              }}
            />
          )}
          <ul className="grid grid-cols-5">
            {links.map((l, i) => (
              <li key={l.to}>
                <TabLink link={l} active={i === active} />
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </div>
  );
}