import { Star, Check, Flag } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { DataTable } from "../components/ui/DataTable";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAdminResource } from "../hooks/useAdminResource";
import { useToast } from "../components/ui/Toast";
import { getReviews, moderateReview } from "../api/adminService";

const Stars = ({ rating }) => (
  <div className="flex items-center gap-0.5 text-zs-gold" aria-label={`${rating} out of 5 stars`}>
    {[...Array(5)].map((_, i) => <Star key={i} size={14} fill={i < rating ? "currentColor" : "none"} strokeWidth={1.5} />)}
  </div>
);

export const Reviews = () => {
  const { data: reviews, loading, error, reload, setData } = useAdminResource(getReviews, []);
  const { push } = useToast();

  const setStatus = async (review, status) => {
    try {
      await moderateReview(review.id, status); // TODO(backend): PATCH /admin/reviews/:id
      setData((prev) => prev.map((r) => (r.id === review.id ? { ...r, status } : r)));
      push(`Review ${status}.`, "success");
    } catch {
      push("Couldn't update this review.", "error");
    }
  };

  return (
    <div>
      <PageHeader title="Reviews" description="Moderate customer feedback before it goes live on product pages." />

      <DataTable
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No reviews yet"
        rows={reviews}
        columns={[
          { key: "product_name", label: "Product" },
          { key: "customer_name", label: "Customer" },
          { key: "rating", label: "Rating", render: (r) => <Stars rating={r.rating} /> },
          { key: "comment", label: "Comment", className: "max-w-xs" },
          { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
          {
            key: "actions", label: "", className: "text-right",
            render: (r) => (
              <div className="flex justify-end gap-1.5">
                <button aria-label="Approve review" onClick={() => setStatus(r, "approved")} className="rounded-lg p-2 text-zs-charcoal/60 hover:bg-emerald-50 hover:text-zs-success"><Check size={15} /></button>
                <button aria-label="Flag review" onClick={() => setStatus(r, "flagged")} className="rounded-lg p-2 text-zs-charcoal/60 hover:bg-red-50 hover:text-zs-danger"><Flag size={15} /></button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
