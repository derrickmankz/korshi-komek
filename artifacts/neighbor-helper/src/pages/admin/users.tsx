import { useEffect, useState } from "react";
import { Link } from "wouter";
import { keepPreviousData } from "@tanstack/react-query";
import { useAdminListUsers, getAdminListUsersQueryKey } from "@workspace/api-client-react";
import type { AdminListUsersFilter } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatTenge } from "@/lib/labels";
import { relativeTimeRu } from "@/lib/format";
import { ChevronLeft, ChevronRight, Search, Star, X } from "lucide-react";
import { UserStatusBadges } from "./user-status";

const PAGE_SIZE = 20;

const FILTERS: { value: AdminListUsersFilter; label: string; key: "all" | "admin" | "blocked" | "unverified" }[] = [
  { value: "all", label: "Все", key: "all" },
  { value: "unverified", label: "Email не подтверждён", key: "unverified" },
  { value: "blocked", label: "Заблокированные", key: "blocked" },
  { value: "admin", label: "Админы", key: "admin" },
];

export function AdminUsers() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<AdminListUsersFilter>("all");
  const [page, setPage] = useState(0);

  // Поиск срабатывает сам через 300 мс после ввода
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const listParams = {
    ...(query ? { search: query } : {}),
    filter,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  };
  const { data, isLoading, isFetching, isError } = useAdminListUsers(listParams, {
    query: {
      queryKey: getAdminListUsersQueryKey(listParams),
      placeholderData: keepPreviousData,
    },
  });

  const users = data?.items ?? [];
  const total = data?.total ?? 0;
  const from = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const to = Math.min((page + 1) * PAGE_SIZE, total);
  const hasNext = (page + 1) * PAGE_SIZE < total;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Пользователи</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Аккаунты платформы: поиск, блокировка, подтверждение email, кошелёк
        </p>
      </div>

      <div className="relative max-w-md mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Имя, email, телефон или никнейм"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 pr-9"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
            aria-label="Очистить поиск"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex gap-2 flex-wrap mb-5">
        {FILTERS.map((f) => {
          const active = filter === f.value;
          const n = data?.counts[f.key];
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => {
                setFilter(f.value);
                setPage(0);
              }}
              className={cn(
                "px-3 py-1.5 rounded-full border text-sm transition-colors",
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background hover:bg-muted text-muted-foreground border-border",
              )}
            >
              {f.label}
              {n !== undefined && (
                <span className={cn("ml-1.5 text-xs", active ? "opacity-90" : "opacity-70")}>{n}</span>
              )}
            </button>
          );
        })}
      </div>

      {isError ? (
        <Card className="p-8 text-center text-sm text-destructive">Не удалось загрузить список пользователей</Card>
      ) : isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-[72px] w-full" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">Никого не нашлось</Card>
      ) : (
        <>
          <div className={cn("space-y-2 transition-opacity", isFetching && "opacity-60")}>
            {users.map((user) => (
              <Link key={user.id} href={`/admin/users/${user.id}`}>
                <Card className="p-3.5 sm:p-4 hover:border-primary/40 hover:shadow-sm transition cursor-pointer">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 border border-primary/20 shrink-0">
                      <AvatarFallback className="bg-primary/10 text-primary text-sm">
                        {user.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-x-2 gap-y-1 flex-wrap">
                        <span className="font-medium truncate">{user.name}</span>
                        {user.username && (
                          <span className="text-xs text-muted-foreground font-mono">@{user.username}</span>
                        )}
                        <UserStatusBadges user={user} />
                      </div>
                      <div className="flex items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground mt-1 flex-wrap">
                        {user.email && <span className="truncate max-w-[220px]">{user.email}</span>}
                        {user.phone && <span>{user.phone}</span>}
                        {user.city && <span>{user.city}</span>}
                        <span className="flex items-center gap-1">
                          <Star className="h-3 w-3 fill-primary text-primary" />
                          {user.rating.toFixed(1)} · {user.completedJobs} вып.
                        </span>
                      </div>
                    </div>

                    <div className="hidden md:block text-right text-xs text-muted-foreground shrink-0 w-40">
                      <div className="text-foreground text-sm font-medium">{formatTenge(user.walletBalanceTenge)}</div>
                      <div>рег. {relativeTimeRu(user.joinedAt)}</div>
                      <div>{user.lastLoginAt ? `вход ${relativeTimeRu(user.lastLoginAt)}` : "ещё не входил"}</div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          <div className="flex items-center justify-between mt-4">
            <p className="text-xs text-muted-foreground">
              {from}–{to} из {total}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-4 w-4 mr-1" />
                Назад
              </Button>
              <Button variant="outline" size="sm" disabled={!hasNext} onClick={() => setPage((p) => p + 1)}>
                Далее
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
