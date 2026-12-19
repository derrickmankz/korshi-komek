import { useQueryClient } from "@tanstack/react-query";
import { authLogout, getGetMeQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Ban } from "lucide-react";

export function BlockedScreen({ reason }: { reason: string | null }) {
  const qc = useQueryClient();

  async function logout() {
    try {
      await authLogout();
    } finally {
      await qc.resetQueries({ queryKey: getGetMeQueryKey() });
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/20 px-4">
      <div className="w-full max-w-sm bg-background rounded-2xl shadow-sm border p-6 text-center">
        <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
          <Ban className="h-6 w-6 text-destructive" />
        </div>
        <h1 className="text-xl font-bold mb-2">Аккаунт заблокирован</h1>
        <p className="text-sm text-muted-foreground mb-1">
          Администратор закрыл доступ к вашему аккаунту.
        </p>
        {reason && <p className="text-sm mb-1">Причина: {reason}</p>}
        <p className="text-sm text-muted-foreground mb-5">
          Если это ошибка, свяжитесь с администрацией платформы.
        </p>
        <Button variant="outline" className="w-full" onClick={logout}>
          Выйти
        </Button>
      </div>
    </div>
  );
}
