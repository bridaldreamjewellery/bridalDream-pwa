import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import { db } from "../lib/db";

export default function Campaigns() {
  const navigate = useNavigate();
  const campaigns = useLiveQuery(() => db.sales.toArray(), [], []);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">Discount campaigns</h1>
          <p className="mt-1 text-sm text-muted">Campaigns from the Appwrite sales table</p>
        </div>
        <ActionButton onClick={() => navigate("/campaigns/new")}>New campaign</ActionButton>
      </header>

      {campaigns.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-muted">No campaigns are on this phone yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {campaigns.map((campaign) => (
            <li key={campaign.id} className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-medium">{campaign.title}</p>
                  <p className="text-sm text-muted">
                    {campaign.discountType === "percentage" ? `${campaign.discountValue}% off` : `Rs ${campaign.discountValue} off`}
                  </p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${campaign.active ? "bg-success/10 text-success" : "bg-surface-alt text-muted"}`}>
                  {campaign.active ? "Active" : "Inactive"}
                </span>
              </div>
              <p className="text-sm text-muted">
                {campaign.startsAt ? new Date(campaign.startsAt).toLocaleDateString() : "No start"} –{" "}
                {campaign.endsAt ? new Date(campaign.endsAt).toLocaleDateString() : "No end"}
              </p>
              {campaign.syncStatus === "pending" && <p className="text-sm text-warning">Waiting to sync</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
