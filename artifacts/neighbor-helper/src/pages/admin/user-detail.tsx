import { useState } from "react";
import { Link, useRoute, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  useAdminGetUser,
  adminBlockUser,
  adminUnblockUser,
  adminVerifyUserEmail,
  adminResendUserVerification,
  adminUnlinkUserTelegram,
  adminWalletCredit,
  adminDeleteUser,
  useGetMe,
  getAdminGetUserQueryKey,
  getAdminListUsersQueryKey,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Loader2,
  Mail,
  Send,
  Star,
  Trash2,
  Unlink,
} from "lucide-react";
import { formatDateRu, relativeTimeRu } from "@/lib/format";
import { formatTenge, statusLabels, txKindLabels } from "@/lib/labels";
import { errorMessage } from "@/lib/errors";
import { UserStatusBadges, adminActionLabels } from "./user-status";
import { EditUserDialog } from "./edit-user-dialog";

const fieldLabels: Record<string, string> = {
  name: "имя",
  username: "никнейм",
  email: "email",
  phone: "телефон",
  addressLine: "адрес",
  bio: "о себе",
};

function translateFields(details: string): string {
  return details
    .split(",")
    .map((k) => fieldLabels[k.trim()] ?? k.trim())
    .join(", ");
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2 text-sm border-b last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="col-span-2 min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function AdminUserDetail() {
  const [, params] = useRoute("/admin/users/:id");
  const id = params?.id ?? "";
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const { data: me } = useGetMe();

  const { data, isLoading, isError, error } = useAdminGetUser(id, {
    query: { queryKey: getAdminGetUserQueryKey(id), enabled: Boolean(id) },
  });

  const [busy, setBusy] = useState<string | null>(null);
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockReason, setBlockReason] = useState("");
  const [amount, setAmount] = useState("");
  const [comment, setComment] = useState("");

  function refresh() {
    void qc.invalidateQueries({ queryKey: getAdminGetUserQueryKey(id) });
    void qc.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
  }

  async function run(key: string, fn: () => Promise<unknown>, okText: string) {
    setBusy(key);
    try {
      await fn();
      toast.success(okText);
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    const notFound = (error as { status?: number } | null)?.status === 404;
    return (
      <div>
        <Link href="/admin/users" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4">
          <ChevronLeft className="h-4 w-4 mr-1" />
          К пользователям
        </Link>
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {notFound ? "Пользователь не найден или уже удалён" : "Не удалось загрузить пользователя"}
        </Card>
      </div>
    );
  }

  const { user, stats, recentTransactions, recentTasks, actions } = data;
  const isSelf = me?.id === user.id;

  async function adjustWallet(e: React.FormEvent) {
    e.preventDefault();
    const amountTenge = parseInt(amount, 10);
    if (!amountTenge) {
      toast.error("Введите сумму (для списания — со знаком минус)");
      return;
    }
    await run(
      "wallet",
      () => adminWalletCredit({ userId: user.id, amountTenge, description: comment.trim() || undefined }),
      amountTenge > 0 ? "Кошелёк пополнен" : "Сумма списана",
    );
    setAmount("");
    setComment("");
  }

  return (
    <div>
      <Link href="/admin/users" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4">
        <ChevronLeft className="h-4 w-4 mr-1" />
        К пользователям
      </Link>

      {user.blockedAt && (
        <Card className="mb-4 p-4 border-destructive/40 bg-destructive/5 flex gap-3 items-start">
          <Ban className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-destructive">Аккаунт заблокирован {relativeTimeRu(user.blockedAt)}</p>
            <p className="text-muted-foreground mt-0.5">
              {user.blockedReason ? `Причина: ${user.blockedReason}` : "Причина не указана"}. Пользователь не может войти и пользоваться сайтом.
            </p>
          </div>
        </Card>
      )}

      <div className="flex items-start gap-4 flex-wrap mb-6">
        <Avatar className="h-14 w-14 border border-primary/20">
          <AvatarFallback className="bg-primary/10 text-primary text-lg">{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold break-words">{user.name}</h1>
          <div className="flex items-center gap-2 flex-wrap mt-1.5">
            {user.username && <span className="text-sm text-muted-foreground font-mono">@{user.username}</span>}
            <UserStatusBadges user={user} />
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <EditUserDialog user={user} isSelf={isSelf} />
          <Link href={`/users/${user.id}`}>
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              Публичный профиль
            </Button>
          </Link>
          {!isSelf &&
            (user.blockedAt ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy === "unblock"}
                onClick={() => run("unblock", () => adminUnblockUser(user.id), "Пользователь разблокирован")}
              >
                {busy === "unblock" && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                Разблокировать
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="text-destructive border-destructive/30 hover:bg-destructive/10 gap-1.5"
                disabled={user.isAdmin}
                title={user.isAdmin ? "Сначала снимите права администратора" : undefined}
                onClick={() => setBlockOpen(true)}
              >
                <Ban className="h-3.5 w-3.5" />
                Заблокировать
              </Button>
            ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5">
            <h2 className="font-semibold mb-2">Профиль</h2>
            <dl>
              <Field label="Email">
                {user.email ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span>{user.email}</span>
                      {user.emailVerified ? (
                        <Badge variant="outline" className="text-green-700 border-green-200 bg-green-50">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          подтверждён
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">не подтверждён</Badge>
                      )}
                    </div>
                    {!user.emailVerified && (
                      <div className="flex gap-2 flex-wrap">
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          disabled={busy === "verify"}
                          onClick={() => run("verify", () => adminVerifyUserEmail(user.id), "Email подтверждён")}
                        >
                          {busy === "verify" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          Подтвердить вручную
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          disabled={busy === "resend"}
                          onClick={() => run("resend", () => adminResendUserVerification(user.id), "Письмо отправлено")}
                        >
                          {busy === "resend" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                          Отправить письмо
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-muted-foreground">не указан</span>
                )}
              </Field>
              <Field label="Телефон">{user.phone ?? <span className="text-muted-foreground">не указан</span>}</Field>
              <Field label="Город">{user.city ?? <span className="text-muted-foreground">не указан</span>}</Field>
              <Field label="Адрес">{user.addressLine ?? <span className="text-muted-foreground">не указан</span>}</Field>
              {user.bio && <Field label="О себе">{user.bio}</Field>}
              <Field label="Telegram">
                {user.telegramLinked ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="flex items-center gap-1.5">
                      <Send className="h-3.5 w-3.5 text-sky-600" />
                      привязан
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={busy === "tg"}
                      onClick={() => run("tg", () => adminUnlinkUserTelegram(user.id), "Telegram отвязан")}
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      Отвязать
                    </Button>
                  </div>
                ) : (
                  <span className="text-muted-foreground">не привязан</span>
                )}
              </Field>
              <Field label="Регистрация">{formatDateRu(user.joinedAt)}</Field>
              <Field label="Последний вход">
                {user.lastLoginAt ? formatDateRu(user.lastLoginAt) : <span className="text-muted-foreground">ещё не входил</span>}
              </Field>
              <Field label="ID">
                <span className="font-mono text-xs text-muted-foreground">{user.id}</span>
              </Field>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="font-semibold mb-3">Кошелёк</h2>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-xs text-muted-foreground">Баланс</p>
                <p className="text-lg font-semibold">{formatTenge(user.walletBalanceTenge)}</p>
              </div>
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-xs text-muted-foreground">Заморожено в сделках</p>
                <p className="text-lg font-semibold">{formatTenge(user.walletHeldTenge)}</p>
              </div>
            </div>

            <form onSubmit={adjustWallet} className="grid sm:grid-cols-[140px_1fr_auto] gap-2 items-end mb-4">
              <div className="space-y-1.5">
                <Label htmlFor="wc-amount" className="text-xs">Сумма, ₸</Label>
                <Input id="wc-amount" type="number" placeholder="+5000 или −5000" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wc-desc" className="text-xs">Комментарий</Label>
                <Input id="wc-desc" placeholder="Например: Kaspi, перевод 19.12" value={comment} onChange={(e) => setComment(e.target.value)} />
              </div>
              <Button type="submit" disabled={busy === "wallet"}>
                {busy === "wallet" && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Применить
              </Button>
            </form>

            {recentTransactions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Операций пока нет</p>
            ) : (
              <ul className="divide-y text-sm">
                {recentTransactions.map((tx) => (
                  <li key={tx.id} className="py-2 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">{txKindLabels[tx.kind] ?? tx.kind}</p>
                      <p className="text-xs text-muted-foreground truncate">{tx.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={tx.amountTenge >= 0 ? "text-green-700 font-medium" : "font-medium"}>
                        {tx.amountTenge > 0 ? "+" : ""}
                        {formatTenge(tx.amountTenge)}
                      </p>
                      <p className="text-xs text-muted-foreground">{relativeTimeRu(tx.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="font-semibold mb-3">Задания</h2>
            {recentTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">Заданий пока нет</p>
            ) : (
              <ul className="divide-y text-sm">
                {recentTasks.map((t) => (
                  <li key={`${t.role}-${t.id}`} className="py-2">
                    <Link href={`/tasks/${t.id}`} className="flex items-center justify-between gap-3 hover:text-primary">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{t.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {t.role === "owner" ? "заказчик" : "исполнитель"} · {relativeTimeRu(t.createdAt)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-medium">{formatTenge(t.priceTenge)}</p>
                        <p className="text-xs text-muted-foreground">
                          {statusLabels[t.status as keyof typeof statusLabels] ?? t.status}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="font-semibold mb-3">Статистика</h2>
            <dl className="text-sm space-y-2">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Рейтинг</dt>
                <dd className="flex items-center gap-1 font-medium">
                  <Star className="h-3.5 w-3.5 fill-primary text-primary" />
                  {user.rating.toFixed(1)} ({user.reviewCount})
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Выполнено заданий</dt>
                <dd className="font-medium">{user.completedJobs}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Создал заданий</dt>
                <dd className="font-medium">{stats.tasksOwned}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Был исполнителем</dt>
                <dd className="font-medium">{stats.tasksExecuted}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Откликов</dt>
                <dd className="font-medium">{stats.offersMade}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Получено отзывов</dt>
                <dd className="font-medium">{stats.reviewsReceived}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="font-semibold mb-3">Журнал действий</h2>
            {actions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Действий администраторов не было</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {actions.map((a) => (
                  <li key={a.id}>
                    <p className="font-medium">{adminActionLabels[a.kind] ?? a.kind}</p>
                    {a.details && (
                      <p className="text-xs text-muted-foreground break-words">
                        {a.kind === "user_update" ? translateFields(a.details) : a.details}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {a.adminName} · {relativeTimeRu(a.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {!isSelf && (
            <Card className="p-5 border-destructive/30">
              <h2 className="font-semibold mb-1 text-destructive">Опасная зона</h2>
              <p className="text-xs text-muted-foreground mb-3">
                Удаление необратимо. Если нужно просто закрыть доступ, лучше заблокировать аккаунт.
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10">
                    <Trash2 className="h-3.5 w-3.5" />
                    Удалить аккаунт
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Удалить пользователя?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Аккаунт «{user.name}» будет удалён, а его задания — отменены. Это действие необратимо.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Отмена</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={async () => {
                        try {
                          await adminDeleteUser(user.id);
                          toast.success("Пользователь удалён");
                          void qc.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
                          navigate("/admin/users");
                        } catch (e) {
                          toast.error(errorMessage(e));
                        }
                      }}
                    >
                      Удалить
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={blockOpen} onOpenChange={setBlockOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Заблокировать «{user.name}»?</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-1">
            <p className="text-sm text-muted-foreground">
              Пользователь сразу потеряет доступ к сайту и не сможет войти. Аккаунт и данные сохранятся, блокировку можно снять.
            </p>
            <Label htmlFor="block-reason">Причина (увидит только администратор и сам пользователь)</Label>
            <Textarea id="block-reason" rows={3} value={blockReason} onChange={(e) => setBlockReason(e.target.value)} className="resize-none" />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Отмена</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={busy === "block"}
              onClick={async () => {
                await run("block", () => adminBlockUser(user.id, { reason: blockReason.trim() || undefined }), "Пользователь заблокирован");
                setBlockOpen(false);
                setBlockReason("");
              }}
            >
              {busy === "block" && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Заблокировать
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
