import { Card } from "@/components/ui/card";
import { Construction } from "lucide-react";

export default function AdminPlaceholder({ title, description }: { title: string; description?: string }) {
  return (
    <div className="p-6">
      <Card className="p-10 text-center space-y-3 border-dashed">
        <Construction className="h-10 w-10 mx-auto text-muted-foreground" />
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          {description ?? "Este módulo forma parte del Super Admin de LIBRA y se habilitará en una fase posterior."}
        </p>
      </Card>
    </div>
  );
}
