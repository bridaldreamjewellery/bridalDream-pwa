import { NavLink, Outlet } from "react-router";

// UI only. The sync bar goes in the marked slot later.
const links = [
  { to: "/", label: "Today", end: true },
  { to: "/products", label: "Products" },
  { to: "/sales", label: "Sales" },
  { to: "/orders", label: "Orders" },
  { to: "/settings", label: "Settings" },
];

export default function Layout() {
  return (
    <div className="min-h-dvh">
      {/* Sync bar slot: <SyncBar /> */}

      {/* extra bottom space so the fixed navigation never covers content */}
      <main className="pb-24">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-5xl grid-cols-5">
          {links.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `flex min-h-14 items-center justify-center px-1 text-sm transition-colors ${
                    isActive ? "font-semibold text-accent" : "text-muted hover:text-text"
                  }`
                }
              >
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}