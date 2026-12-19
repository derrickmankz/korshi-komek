import type {
  ActivityRow,
  OfferRow,
  ReviewRow,
  TaskRow,
  User,
  WalletTransactionRow,
} from "@workspace/db";
import { COMMISSION_PERCENT } from "./currentUser";

/** Кто смотрит. Личные данные (email, телефон, адрес, баланс) видны только владельцу и админу. */
export type Viewer = { id: string; isAdmin: boolean };

export function viewerOf(res: { locals: Record<string, unknown> }): Viewer | undefined {
  return res.locals["viewer"] as Viewer | undefined;
}

function canSeePrivate(u: User, viewer?: Viewer): boolean {
  return Boolean(viewer && (viewer.isAdmin || viewer.id === u.id));
}

export function serializeUser(u: User, viewer?: Viewer) {
  const priv = canSeePrivate(u, viewer);
  const rating =
    u.reviewCount > 0
      ? Math.round((u.ratingSum / u.reviewCount) * 10) / 10
      : 0;
  return {
    id: u.id,
    name: u.name,
    username: u.username ?? null,
    email: priv ? (u.email ?? null) : null,
    phone: priv ? (u.phone ?? null) : null,
    addressLine: priv ? (u.addressLine ?? null) : null,
    avatarUrl: u.avatarUrl ?? null,
    bio: u.bio ?? null,
    rating,
    reviewCount: u.reviewCount,
    completedJobs: u.completedJobs,
    city: u.city ?? null,
    district: u.district ?? null,
    isAdmin: u.isAdmin,
    joinedAt: u.joinedAt.toISOString(),
    walletBalanceTenge: priv ? u.walletBalanceTenge : 0,
  };
}

export function serializeAdminUser(u: User) {
  return {
    ...serializeUser(u, { id: u.id, isAdmin: true }),
    walletHeldTenge: u.walletHeldTenge,
    blockedAt: u.blockedAt ? u.blockedAt.toISOString() : null,
    blockedReason: u.blockedReason ?? null,
    emailVerified: Boolean(u.emailVerifiedAt),
    telegramLinked: Boolean(u.telegramChatId),
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
  };
}

export function serializeTask(
  t: TaskRow,
  owner: User,
  executor: User | null,
  offerCount: number,
  viewer?: Viewer,
) {
  // Номер для перевода и сумма нужны только заказчику (и админу); исполнитель видит свой номер сам.
  const isOwnerView = Boolean(viewer && (viewer.isAdmin || viewer.id === t.ownerId));
  const paymentPhone =
    isOwnerView && t.status === "awaiting_payment" && executor?.phone
      ? executor.phone
      : null;
  const paymentAmount =
    t.status === "awaiting_payment"
      ? (t.escrowAmountTenge ?? t.priceTenge)
      : null;

  return {
    id: t.id,
    title: t.title,
    description: t.description,
    category: t.category,
    status: t.status,
    awaitingReview: t.awaitingReview,
    priceTenge: t.priceTenge,
    useEscrow: t.useEscrow,
    address: t.address,
    distanceMeters: t.distanceMeters,
    latitude: t.latitude,
    longitude: t.longitude,
    deadline: t.deadline ? t.deadline.toISOString() : null,
    owner: serializeUser(owner, viewer),
    executor: executor ? serializeUser(executor, viewer) : null,
    offerCount,
    createdAt: t.createdAt.toISOString(),
    paymentPhone,
    paymentAmount,
  };
}

/** Заказчик и админ видят все отклики; остальные — только свои. */
export function visibleOffers(rows: OfferRow[], ownerId: string, viewer?: Viewer): OfferRow[] {
  if (viewer && (viewer.isAdmin || viewer.id === ownerId)) return rows;
  return rows.filter((o) => viewer && o.executorId === viewer.id);
}

export function serializeOffer(o: OfferRow, executor: User, viewer?: Viewer) {
  return {
    id: o.id,
    taskId: o.taskId,
    executor: serializeUser(executor, viewer),
    priceTenge: o.priceTenge,
    message: o.message,
    status: o.status,
    createdAt: o.createdAt.toISOString(),
  };
}

export function serializeReview(r: ReviewRow, fromUser: User, toUser: User, viewer?: Viewer) {
  return {
    id: r.id,
    taskId: r.taskId,
    fromUser: serializeUser(fromUser, viewer),
    toUser: serializeUser(toUser, viewer),
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
  };
}

export function serializeWalletTx(t: WalletTransactionRow) {
  return {
    id: t.id,
    kind: t.kind,
    amountTenge: t.amountTenge,
    taskId: t.taskId ?? null,
    description: t.description,
    createdAt: t.createdAt.toISOString(),
  };
}

export function serializeActivity(a: ActivityRow) {
  return {
    id: a.id,
    kind: a.kind,
    message: a.message,
    taskId: a.taskId ?? null,
    userName: a.userName ?? null,
    createdAt: a.createdAt.toISOString(),
  };
}

export function serializeEscrow(t: TaskRow) {
  return {
    active: t.useEscrow,
    amountTenge: t.escrowAmountTenge ?? null,
    commissionTenge: t.escrowCommissionTenge ?? null,
    commissionPercent: COMMISSION_PERCENT,
    payoutTenge: t.escrowPayoutTenge ?? null,
    status: t.escrowStatus ?? "none",
  };
}
