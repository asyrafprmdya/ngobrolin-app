"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Users } from "lucide-react";
import { useChat } from "@/context/ChatContext";
import { AddFriendForm } from "./AddFriendForm";
import { FriendList } from "./FriendList";
import { FriendSearch } from "./FriendSearch";
import { FriendTabs, type FriendTabKey } from "./FriendTabs";

export function FriendsView() {
  const {
    friends,
    friendRequests,
    friendsLoading,
    friendsError,
    refreshFriends,
  } = useChat();
  const [activeTab, setActiveTab] = useState<FriendTabKey>("online");
  const [searchQuery, setSearchQuery] = useState("");

  const onlineFriends = friends.filter(
    (f) => f.status === "online" || f.status === "idle" || f.status === "dnd"
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleFriends = (
    activeTab === "online" ? onlineFriends : friends
  ).filter((friend) => {
    if (!normalizedQuery) {
      return true;
    }
    return (
      friend.displayName.toLowerCase().includes(normalizedQuery) ||
      friend.username.toLowerCase().includes(normalizedQuery)
    );
  });

  const visibleRequests = friendRequests.filter((req) => {
    if (!normalizedQuery) {
      return true;
    }
    return (
      req.user.displayName.toLowerCase().includes(normalizedQuery) ||
      req.user.username.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <div className="flex h-full flex-col overflow-hidden bg-canvas">
      <header className="flex flex-col gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Link
            href="/app"
            aria-label="Kembali ke daftar percakapan"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <Users className="h-5 w-5 text-ink-secondary" />
          <h1 className="text-base font-bold text-ink-primary">Teman</h1>
        </div>

        <FriendTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          onlineCount={onlineFriends.length}
          allCount={friends.length}
          pendingCount={friendRequests.length}
        />
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-3xl space-y-4">
          {activeTab === "add" ? (
            <AddFriendForm />
          ) : (
            <>
              <FriendSearch value={searchQuery} onChange={setSearchQuery} />
              <FriendList
                tab={activeTab}
                friends={visibleFriends}
                requests={visibleRequests}
                loading={friendsLoading}
                error={friendsError}
                onRetry={() => void refreshFriends()}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}