import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  useAdminUpdateUser,
  getAdminGetUserQueryKey,
  getAdminListUsersQueryKey,
} from "@workspace/api-client-react";
import type { AdminUser } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Loader2, Pencil } from "lucide-react";
import { errorMessage } from "@/lib/errors";

export function EditUserDialog({ user, isSelf }: { user: AdminUser; isSelf: boolean }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();

  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [address, setAddress] = useState(user.addressLine ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [isAdmin, setIsAdmin] = useState(user.isAdmin);
  const [password, setPassword] = useState("");

  const updateMut = useAdminUpdateUser({
    mutation: {
      onSuccess: () => {
        toast.success("Изменения сохранены");
        setOpen(false);
        void qc.invalidateQueries({ queryKey: getAdminGetUserQueryKey(user.id) });
        void qc.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
      },
      onError: (e: unknown) => toast.error(errorMessage(e, "Не удалось сохранить")),
    },
  });

  function handleOpen(v: boolean) {
    setOpen(v);
    if (v) {
      setName(user.name);
      setUsername(user.username ?? "");
      setEmail(user.email ?? "");
      setPhone(user.phone ?? "");
      setAddress(user.addressLine ?? "");
      setBio(user.bio ?? "");
      setIsAdmin(user.isAdmin);
      setPassword("");
    }
  }

  function handleSave() {
    if (name.trim().length < 2) {
      toast.error("Имя должно быть не короче 2 символов");
      return;
    }
    if (password && password.length < 6) {
      toast.error("Пароль должен быть не короче 6 символов");
      return;
    }
    const data: Record<string, unknown> = {
      name: name.trim(),
      username: username.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      addressLine: address.trim() || null,
      bio: bio.trim() || null,
      isAdmin,
    };
    if (password) data["password"] = password;
    updateMut.mutate({ id: user.id, data });
  }

  const emailChanged = (email.trim().toLowerCase() || null) !== (user.email ?? null);

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Pencil className="h-3.5 w-3.5" />
          Редактировать
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Редактировать пользователя</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="u-name">Имя</Label>
              <Input id="u-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-username">Никнейм</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">@</span>
                <Input
                  id="u-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="username"
                  className="pl-7"
                />
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="u-email">Email</Label>
              <Input id="u-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              {emailChanged && (
                <p className="text-xs text-amber-700">После смены email его нужно подтвердить заново.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-phone">Телефон</Label>
              <Input id="u-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 777 000 00 00" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="u-address">Адрес</Label>
            <Input id="u-address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="u-bio">О себе</Label>
            <Textarea id="u-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={2} className="resize-none" />
          </div>

          <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/40">
            <div>
              <p className="text-sm font-medium">Права администратора</p>
              <p className="text-xs text-muted-foreground">
                {isSelf ? "Нельзя снять права с самого себя" : "Доступ к панели управления"}
              </p>
            </div>
            <Switch checked={isAdmin} onCheckedChange={setIsAdmin} disabled={isSelf} />
          </div>

          <Separator />

          <div className="space-y-1.5">
            <Label htmlFor="u-pwd">Новый пароль</Label>
            <Input
              id="u-pwd"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Оставьте пустым, чтобы не менять"
              autoComplete="new-password"
            />
            <p className="text-xs text-muted-foreground">Минимум 6 символов. Пользователь войдёт с этим паролем.</p>
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Отмена</Button>
          </DialogClose>
          <Button onClick={handleSave} disabled={updateMut.isPending}>
            {updateMut.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
