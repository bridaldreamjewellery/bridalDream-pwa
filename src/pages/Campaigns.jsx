import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { BadgePercent, CalendarClock, CircleCheck, PauseCircle, Plus, TimerOff } from "lucide-react";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SearchInput from "../ui/custom/inputs/SearchInput";
import StatTile from "../ui/graphs/StatTile";
import { db } from "../lib/db";
import {
  asList,
  campaignStatus,
  describeScope,
  fmtDate,
  formatDiscount,
  rs,
  STATUS_META,
  timeNote,
} from "../lib/campaigns";
import { EmptyState, FilterChips, Meta, PageHeader, PageShell, StatusPill } from "../components/ui";

const RANK = { live: 0, scheduled: 1, paused: 2, ended: 3 };

function CampaignCard({ campaign, status }) {
  const meta = STATUS_META[status];
  const excluded = asList(campaign.excludedProductIds).length;
  const min = Number(campaign.minOrderAmount || 0);
  const note = timeNote(campaign, status);

  return (
    <li className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-40">
          <h2 className="break-words font-semibold leading-snug">{campaign.title}</h2>
          {campaign.badgeLabel && (
            <p className="mt-1 text-xs font-medium text-accent">Badge: {campaign.badgeLabel}</p>
          )}
        </div>
        <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
      </div>

      <p className="mt-3 text-2xl font-semibold text-accent">{formatDiscount(campaign)}</p>
      {campaign.description && <p className="mt-1 line-clamp-2 break-words text-sm text-muted">{campaign.description}</p>}
      {campaign.bannerText && (
        <p className="mt-3 break-words rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent">
          {campaign.bannerText}
        </p>
      )}

      <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-3 border-t border-border pt-4 min-[380px]:grid-cols-2">
        <Meta label="Starts">{fmtDate(campaign.startsAt)}</Meta>
        <Meta label="Ends">{fmtDate(campaign.endsAt)}</Meta>
        <Meta label="Applies to">
          {describeScope(campaign)}
          {excluded > 0 && <span className="block text-xs font-normal text-muted">{excluded} excluded</span>}
        </Meta>
        <Meta label="Minimum order">{min > 0 ? rs(min) : "None"}</Meta>
        <Meta label="Stacking">{campaign.stackable ? "Can combine" : "Stands alone"}</Meta>
        <Meta label="Priority">{Number(campaign.priority || 0)}</Meta>
      </dl>

      {(note || campaign.syncStatus === "pending") && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <span className="text-muted">{note}</span>
          {campaign.syncStatus === "pending" && <span className="text-warning">Waiting to sync</span>}
        </div>
      )}
    </li>
  );
}

export default function Campaigns() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const rows = useLiveQuery(() => db.sales.toArray(), [], []);

  const campaigns = useMemo(
    () => rows.map((campaign) => ({ campaign, status: campaignStatus(campaign) })),
    [rows],
  );
  const counts = useMemo(() => {
    const total = { all: campaigns.length, live: 0, scheduled: 0, paused: 0, ended: 0 };
    campaigns.forEach(({ status }) => (total[status] += 1));
    return total;
  }, [campaigns]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns
      .filter(({ campaign, status }) => {
        const text = `${campaign.title ?? ""} ${campaign.badgeLabel ?? ""} ${campaign.description ?? ""}`.toLowerCase();
        return (filter === "all" || status === filter) && (!q || text.includes(q));
      })
      .sort(
        (a, b) =>
          RANK[a.status] - RANK[b.status] ||
          String(b.campaign.startsAt ?? "").localeCompare(String(a.campaign.startsAt ?? "")),
      );
  }, [campaigns, search, filter]);

  const tiles = [
    { label: "Live now", value: counts.live, icon: CircleCheck },
    { label: "Scheduled", value: counts.scheduled, icon: CalendarClock },
    { label: "Paused", value: counts.paused, icon: PauseCircle },
    { label: "Ended", value: counts.ended, icon: TimerOff },
  ];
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
        title="Discount campaigns"
        subtitle="Sales from your Appwrite sales table"
        action={
          <ActionButton icon={Plus} onClick={() => navigate("/campaigns/new")}>
            New campaign
          </ActionButton>
        }
      />

      <section aria-label="Campaign totals" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <StatTile
            key={tile.label}
            label={tile.label}
            value={tile.value}
            icon={tile.icon}
            format={(n) => n.toLocaleString("en-PK")}
          />
        ))}
      </section>

      <SearchInput value={search} onSearch={setSearch} placeholder="Search campaigns" />
      <FilterChips options={filters} value={filter} onChange={setFilter} />

      {rows.length === 0 ? (
        <EmptyState
          icon={BadgePercent}
          title="No campaigns on this phone yet"
          text="Create a discount and it will show on the shop once it syncs."
          action={<ActionButton onClick={() => navigate("/campaigns/new")}>New campaign</ActionButton>}
        />
      ) : shown.length === 0 ? (
        <EmptyState icon={BadgePercent} title="No campaigns match this view" text="Try another filter or search." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {shown.map(({ campaign, status }) => (
            <CampaignCard key={campaign.id} campaign={campaign} status={status} />
          ))}
        </ul>
      )}
    </PageShell>
  );
}