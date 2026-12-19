import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] w-full flex items-center justify-center">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2 items-center">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <h1 className="text-2xl font-bold">Страница не найдена</h1>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Такой страницы нет или она была удалена.
          </p>
          <Link href="/">
            <Button>К ленте заданий</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
