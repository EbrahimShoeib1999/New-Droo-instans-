import * as React from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface PlatformChartCardProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function PlatformChartCard({
  title,
  description,
  action,
  children,
  className,
}: PlatformChartCardProps) {
  return (
    <div
      className={cn(
        "w-full min-w-0 max-w-full rounded-xl border border-default-200/70 bg-background shadow-sm",
        className,
      )}
    >
      <Card className="min-w-0">
        <CardHeader className="flex min-w-0 flex-row items-start justify-between gap-2 space-y-0">
          <div className="min-w-0 space-y-1.5">
            <CardTitle className="text-base font-bold">{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {action}
        </CardHeader>
        <CardContent className="min-w-0">{children}</CardContent>
      </Card>
    </div>
  );
}

export default PlatformChartCard;
