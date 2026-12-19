import type { AdminUser } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Ban, MailWarning, ShieldCheck, Send } from "lucide-react";

export function UserStatusBadges({ user }: { user: AdminUser }) {
  return (
    <>
      {user.isAdmin && (
        <Badge variant="outline" className="text-primary border-primary/40 bg-primary/5">
          <ShieldCheck className="h-3 w-3 mr-1" />
          Админ
        </Badge>
      )}
      {user.blockedAt && (
        <Badge variant="outline" className="text-destructive border-destructive/40 bg-destructive/5">
          <Ban className="h-3 w-3 mr-1" />
          Заблокирован
        </Badge>
      )}
      {user.email && !user.emailVerified && (
        <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">
          <MailWarning className="h-3 w-3 mr-1" />
          Email не подтверждён
        </Badge>
      )}
      {user.telegramLinked && (
        <Badge variant="outline" className="text-sky-700 border-sky-200 bg-sky-50">
          <Send className="h-3 w-3 mr-1" />
          Telegram
        </Badge>
      )}
    </>
  );
}

export const adminActionLabels: Record<string, string> = {
  user_update: "Изменены данные",
  user_block: "Заблокирован",
  user_unblock: "Разблокирован",
  user_delete: "Аккаунт удалён",
  user_verify_email: "Email подтверждён вручную",
  user_resend_verification: "Письмо подтверждения отправлено",
  user_unlink_telegram: "Telegram отвязан",
  user_password_reset: "Пароль изменён",
  user_make_admin: "Выданы права администратора",
  user_remove_admin: "Сняты права администратора",
  wallet_adjust: "Корректировка кошелька",
};
