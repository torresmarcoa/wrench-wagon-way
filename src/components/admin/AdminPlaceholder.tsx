import { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Props {
  title: string;
  description?: string;
  roles?: string[];
  children?: ReactNode;
}

export function AdminPlaceholder({ title, description, roles, children }: Props) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(roles ?? []).map((r) => (
            <Badge key={r} variant="secondary" className="font-normal">
              {r}
            </Badge>
          ))}
        </div>
      </div>

      <Card className="border-border/70 bg-card shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Módulo en construcción
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {children ?? (
            <p>
              Esta sección forma parte de la arquitectura inicial del panel
              Super Admin. La lógica de negocio se habilitará en una fase
              posterior.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
