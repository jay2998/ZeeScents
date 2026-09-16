export const StatCard = ({ label, value, icon: Icon, trend, tone = "default" }) => {
  const trendPositive = typeof trend === "number" ? trend >= 0 : null;
  return (
    <div className="rounded-2xl border border-zs-beigeLine bg-white p-5 shadow-zs">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-zs-charcoal/45">{label}</p>
        {Icon ? (
          <span className={"rounded-full p-2 " + (tone === "gold" ? "bg-zs-gold/10 text-zs-gold" : "bg-zs-beige text-zs-charcoal/70")}>
            <Icon size={16} strokeWidth={1.75} />
          </span>
        ) : null}
      </div>
      <p className="zs-display mt-4 text-[1.85rem] font-medium text-zs-charcoal">{value}</p>
      {trendPositive !== null ? (
        <p className={"mt-2 text-xs font-medium " + (trendPositive ? "text-zs-success" : "text-zs-danger")}>
          {trendPositive ? "▲" : "▼"} {Math.abs(trend)}% vs last period
        </p>
      ) : null}
    </div>
  );
};
