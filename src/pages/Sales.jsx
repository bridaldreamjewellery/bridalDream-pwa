// src/pages/Sales.jsx
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { BadgePercent, CalendarClock, CircleCheck, PauseCircle, Plus, TimerOff } from "lucide-react";
import { useNavigate } from "react-router";
import { closeSale, deleteFormDraft, deleteSale, setSaleActive } from "../lib/repo";
import { retryAllFailed, syncNow } from "../lib/sync";
import FilterBar from "../components/FilterBar";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SearchInput from "../ui/custom/inputs/SearchInput";
import { db } from "../lib/db";
import {
  asList, describeScope, fmtDate, formatDiscount, progress, rs,
  saleStatus, STATUS_META, STATUS_RANK, timeNote,
} from "../lib/sales";
import { EmptyState, Meta, PageHeader, PageShell, Stat, StatusPill } from "../components/ui";

const countLabel = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function SaleCard({ sale, status, onEdit, onDelete }) {
  const meta = STATUS_META[status];
  const excluded = asList(sale.excludedProductIds).length;
  const min = Number(sale.minOrderAmount || 0);

  return (
    <li className={`min-w-0 overflow-hidden rounded-2xl border ${
      status === "draft" ? "border-accent bg-accent-soft" : "border-border bg-surface"
    }`}>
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

      <div className="flex flex-wrap gap-2 border-t border-border p-3 min-[360px]:px-4">
        <ActionButton size="sm" variant="secondary" onClick={onEdit}>Edit</ActionButton>
        {status === "draft" && (
          <ActionButton size="sm" variant="secondary" onClick={onDelete}>Delete draft</ActionButton>
        )}
        {status !== "ended" && status !== "draft" && (
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => {
              if (window.confirm(`Close "${sale.title}" now? Customers will no longer get this discount.`)) {
                closeSale(sale.id).catch((error) => window.alert(error.message));
              }
            }}
          >
            Close sale
          </ActionButton>
        )}
        {status !== "ended" && status !== "draft" && (
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() =>
              setSaleActive(sale.id, status === "paused").catch((error) => window.alert(error.message))
            }
          >
            {status === "paused" ? "Resume sale" : "Pause sale"}
          </ActionButton>
        )}
      </div>
    </li>
  );
}

function LocalSaleDraftCard({ draft, onContinue, onDiscard, onDeleteItem }) {
  const values = draft.values ?? {};
  const linkedId = draft.targetId ?? draft.remoteId;

  return (
    <li className="min-w-0 space-y-3 rounded-2xl border border-accent bg-accent-soft p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="break-words font-semibold leading-snug">{values.title?.trim() || "Untitled sale"}</h2>
          <p className="mt-1 text-sm text-accent">
            {draft.targetId ? "Unsaved edits" : draft.localOnly ? "Device-only draft" : "Local draft"}
            {draft.remoteId && !draft.targetId ? " · Appwrite draft" : ""}
          </p>
        </div>
        <StatusPill tone="accent">Draft</StatusPill>
      </div>
      <p className="text-xl font-semibold text-accent">
        {formatDiscount({ discountType: values.discountType, discountValue: values.discountValue || 0 })}
      </p>
      <p className="text-sm text-muted">
        {values.productIds?.length
          ? `${countLabel(values.productIds.length, "product")}`
          : values.categories?.length
            ? values.categories.join(", ")
            : values.groups?.length
              ? values.groups.join(", ")
              : "All products"}
      </p>
      <div className="flex flex-wrap gap-2">
        <ActionButton size="sm" onClick={onContinue}>Continue</ActionButton>
        <ActionButton size="sm" variant="secondary" onClick={onDiscard}>Discard local draft</ActionButton>
        {linkedId && (
          <ActionButton size="sm" variant="secondary" onClick={onDeleteItem}>Delete Appwrite item</ActionButton>
        )}
      </div>
    </li>
  );
}

export default function Sales() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const rows = useLiveQuery(() => db.sales.toArray(), [], []);
  const formDrafts = useLiveQuery(
    () => db.form_drafts.where("type").equals("sale").toArray(),
    [],
    [],
  );

  const problems = useLiveQuery(() => db.outbox.filter((l) => l.table === "sales" && Boolean(l.lastError)).toArray(), [], []);

  const sales = useMemo(() => {
    const representedIds = new Set(
      formDrafts.flatMap((draft) => [draft.targetId, draft.remoteId]).filter(Boolean),
    );
    return rows
      .filter((sale) => !representedIds.has(sale.id))
      .map((sale) => ({ sale, status: saleStatus(sale) }));
  }, [rows, formDrafts]);
  const counts = useMemo(() => {
    const total = { all: sales.length + formDrafts.length, draft: formDrafts.length, live: 0, scheduled: 0, paused: 0, ended: 0 };
    sales.forEach(({ status }) => (total[status] += 1));
    return total;
  }, [sales, formDrafts]);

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

  const localDrafts = useMemo(() => {
    if (filter !== "all" && filter !== "draft") return [];
    const q = search.trim().toLowerCase();
    return formDrafts
      .filter((draft) => {
        const values = draft.values ?? {};
        return !q || `${values.title ?? ""} ${values.badgeLabel ?? ""} ${values.description ?? ""}`.toLowerCase().includes(q);
      })
      .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));
  }, [formDrafts, search, filter]);

  const filters = [
    { value: "all", label: "All", count: counts.all },
    { value: "draft", label: "Drafts", count: counts.draft },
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

      {problems.length > 0 && (
        <div role="alert" className="rounded-2xl border border-border bg-surface p-4 text-sm">
          {[...new Set(problems.map((l) => l.lastError))].map((message) => (
            <p key={message} className="text-error">Sale sync problem: {message}</p>
          ))}
          <ActionButton size="sm" onClick={() => retryAllFailed().then(syncNow)}>Try again</ActionButton>
        </div>
      )}

      <section aria-label="Sale totals" className="grid grid-cols-2 gap-2 min-[360px]:gap-3 lg:grid-cols-4">
        <div className="stat-grad stat-grad-green"><Stat label="Live now" value={counts.live} icon={CircleCheck} /></div>
        <div className="stat-grad stat-grad-gold"><Stat label="Scheduled" value={counts.scheduled} icon={CalendarClock} /></div>
        <div className="stat-grad stat-grad-rose"><Stat label="Paused" value={counts.paused} icon={PauseCircle} /></div>
        <div className="stat-grad stat-grad-lavender"><Stat label="Ended" value={counts.ended} icon={TimerOff} /></div>
      </section>

      <SearchInput value={search} onSearch={setSearch} placeholder="Search sales" />
      <div className="filter-grad filter-grad-sales"><FilterBar options={filters} value={filter} onChange={setFilter} /></div>

      {rows.length === 0 && formDrafts.length === 0 ? (
        <EmptyState
          icon={BadgePercent}
          title="No sales on this phone yet"
          text="Create a discount and it shows on the shop once it syncs."
          action={<ActionButton onClick={() => navigate("/sales/new")}>New sale</ActionButton>}
        />
      ) : shown.length === 0 && localDrafts.length === 0 ? (
        <EmptyState icon={BadgePercent} title="No sales match this view" text="Try another filter or search." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
          {localDrafts.map((draft) => (
            <LocalSaleDraftCard
              key={draft.id}
              draft={draft}
              onContinue={() => {
                const routeId = draft.routeId ?? draft.id.replace(/^sale-new-/, "");
                navigate(draft.targetId
                  ? `/sales/new?edit=${encodeURIComponent(draft.targetId)}`
                  : `/sales/new?draft=${encodeURIComponent(routeId)}`);
              }}
              onDiscard={async () => {
                if (!window.confirm("Discard this local draft? Any Appwrite item will remain.")) return;
                try {
                  await deleteFormDraft(draft.id);
                } catch (error) {
                  window.alert(error?.message ?? "The local draft could not be discarded.");
                }
              }}
              onDeleteItem={async () => {
                const id = draft.targetId ?? draft.remoteId;
                if (!window.confirm("Delete the Appwrite item? This cannot be undone. The local draft will be kept on this device.")) return;
                try {
                  await deleteSale(id);
                } catch (error) {
                  window.alert(error?.message ?? "The Appwrite item could not be deleted.");
                }
              }}
            />
          ))}
          {shown.map(({ sale, status }) => (
            <SaleCard
              key={sale.id}
              sale={sale}
              status={status}
              onEdit={() => navigate(`/sales/new?edit=${sale.id}`)}
              onDelete={() => {
                if (window.confirm(`Delete the Appwrite draft "${sale.title}"? This cannot be undone.`)) {
                  deleteSale(sale.id).catch((error) => window.alert(error?.message ?? "The Appwrite item could not be deleted."));
                }
              }}
            />
          ))}
        </ul>
      )}
    </PageShell>
  );
}