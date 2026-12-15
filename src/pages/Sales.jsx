// src/pages/Sales.jsx
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { BadgePercent, CalendarClock, CircleCheck, PauseCircle, Plus, TimerOff } from "lucide-react";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SearchInput from "../ui/custom/inputs/SearchInput";
import { db } from "../lib/db";
import {
  asList, describeScope, fmtDate, formatDiscount, progress, rs,
  saleStatus, STATUS_META, STATUS_RANK, timeNote,
} from "../lib/sales";
import { EmptyState, FilterChips, Meta, PageHeader, PageShell, Stat, StatusPill } from "../components/ui";

function SaleCard({ sale, status }) {
  const meta = STATUS_META[status];
  const excluded = asList(sale.excludedProductIds).length;
  const min = Number(sale.minOrderAmount || 0);

  return (
    <li className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="space-y-3 p-3 min-[360px]:p-4">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0 flex-1 basis-36">
            <h2 className="break-words font-semibold leading-snug">{sale.title}</h2>
            {sale.badgeLabel && <p className="mt-0.5 text-xs font-medium text-accent">Badge: {sale.badgeLabel}</p>}
          </div>
          <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
        </div>

        <p className="text-2xl font-semibold text-accent">{formatDiscount(sale)}</p>
        {sale.description && <p className="line-clamp-2 break-words text-sm text-muted">{sale.description}</p>}
        {sale.bannerText && (
          <p className="break-words rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent">{sale.bannerText}</p>
        )}

        {status === "live" && (
          <div className="space-y-1">
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-alt" role="progressbar" aria-valuenow={progress(sale)} aria-valuemin={0} aria-valuemax={100} aria-label="Time used">
              <div className="h-full rounded-full bg-accent" style={{ width: `${progress(sale)}%` }} />
            </div>
          </div>
        )}
      </div>

      <dl className="grid grid-cols-1 gap-x-4 gap-y-3 border-t border-border p-3 min-[380px]:grid-cols-2 min-[360px]:p-4">
        <Meta label="Starts">{fmtDate(sale.startsAt)}</Meta>
        <Meta label="Ends">{fmtDate(sale.endsAt)}</Meta>
        <Meta label="Applies to">
          {describeScope(sale)}
          {excluded > 0 && <span className="block text-xs font-normal text-muted">{excluded} left out</span>}
        </Meta>
        <Meta label="Minimum order">{min > 0 ? rs(min) : "None"}</Meta>
        <Meta label="Combining">{sale.stackable ? "Can combine" : "Stands alone"}</Meta>
        <Meta label="Priority">{Number(sale.priority || 0)}</Meta>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border bg-surface-alt px-3 py-2 text-sm min-[360px]:px-4">
        <span className="text-muted">{timeNote(sale, status)}</span>
        {sale.syncStatus === "pending" && <span className="text-warning">Waiting to sync</span>}
        {sale.syncStatus === "failed" && <span className="text-error">Sync failed</span>}
      </div>
    </li>
  );
}

export default function Sales() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const rows = useLiveQuery(() => db.sales.toArray(), [], []);

  const sales = useMemo(() => rows.map((sale) => ({ sale, status: saleStatus(sale) })), [rows]);
  const counts = useMemo(() => {
    const total = { all: sales.length, live: 0, scheduled: 0, paused: 0, ended: 0 };
    sales.forEach(({ status }) => (total[status] += 1));
    return total;
  }, [sales]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales
      .filter(({ sale, status }) => {
        const text = `${sale.title ?? ""} ${sale.badgeLabel ?? ""} ${sale.description ?? ""}`.toLowerCase();
        return (filter === "all" || status === filter) && (!q || text.includes(q));
      })
      .sort(
        (a, b) =>
          STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
          String(b.sale.startsAt ?? "").localeCompare(String(a.sale.startsAt ?? "")),
      );
  }, [sales, search, filter]);

  const filters = [
    { value: "all", label: "All", count: counts.all },
    { value: "live", label: "Live", count: counts.live },
    { value: "scheduled", label: "Scheduled", count: counts.scheduled },
    { value: "paused", label: "Paused", count: counts.paused },
    { value: "ended", label: "Ended", count: counts.ended },
  ];

  return (
    <PageShell>
      <PageHeader
        title="Sales"
        subtitle="Discounts shown on the shop"
        action={<ActionButton icon={Plus} onClick={() => navigate("/sales/new")}>New sale</ActionButton>}
      />

      <section aria-label="Sale totals" className="grid grid-cols-2 gap-2 min-[360px]:gap-3 lg:grid-cols-4">
        <Stat label="Live now" value={counts.live} icon={CircleCheck} />
        <Stat label="Scheduled" value={counts.scheduled} icon={CalendarClock} />
        <Stat label="Paused" value={counts.paused} icon={PauseCircle} />
        <Stat label="Ended" value={counts.ended} icon={TimerOff} />
      </section>

      <SearchInput value={search} onSearch={setSearch} placeholder="Search sales" />
      <FilterChips options={filters} value={filter} onChange={setFilter} />

      {rows.length === 0 ? (
        <EmptyState
          icon={BadgePercent}
          title="No sales on this phone yet"
          text="Create a discount and it shows on the shop once it syncs."
          action={<ActionButton onClick={() => navigate("/sales/new")}>New sale</ActionButton>}
        />
      ) : shown.length === 0 ? (
        <EmptyState icon={BadgePercent} title="No sales match this view" text="Try another filter or search." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
          {shown.map(({ sale, status }) => (
            <SaleCard key={sale.id} sale={sale} status={status} />
          ))}
        </ul>
      )}
    </PageShell>
  );
}