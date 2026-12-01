"use client";

export type FriendTabKey = "online" | "all" | "pending" | "add";

type FriendTabsProps = {
  activeTab: FriendTabKey;
  onChange: (tab: FriendTabKey) => void;
  onlineCount: number;
  allCount: number;
  pendingCount: number;
};

export function FriendTabs({
  activeTab,
  onChange,
  onlineCount,
  allCount,
  pendingCount,
}: FriendTabsProps) {
  const tabs: Array<{ key: FriendTabKey; label: string; count?: number }> = [
    { key: "online", label: "Online", count: onlineCount },
    { key: "all", label: "Semua", count: allCount },
    { key: "pending", label: "Pending", count: pendingCount },
  ];

  return (
    <div
      role="tablist"
      aria-label="Filter daftar teman"
      className="flex flex-wrap items-center gap-1.5"
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-ui px-3 py-1.5 text-sm font-medium transition md:min-h-[34px] ${
              active
                ? "bg-surface text-ink-primary"
                : "text-ink-secondary hover:bg-surface/60 hover:text-ink-primary"
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs ${
                  tab.key === "pending" && tab.count > 0
                    ? "bg-status-dnd text-white"
                    : "bg-sidebar text-ink-secondary"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}

      <button
        role="tab"
        type="button"
        aria-selected={activeTab === "add"}
        onClick={() => onChange("add")}
        className={`min-h-[44px] rounded-ui px-3 py-1.5 text-sm font-semibold transition md:min-h-[34px] ${
          activeTab === "add"
            ? "bg-status-online/20 text-status-online ring-1 ring-status-online"
            : "bg-status-online text-white hover:opacity-90"
        }`}
      >
        Tambah Teman
      </button>
    </div>
  );
}