"use client";

import { ArrowUpRight, Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type OnboardingTask = {
  id: string;
  title: string;
  description: string;
  completed?: boolean;
  action?: "settings" | "profile";
};

export function OnboardingCard({
  businessId,
  businessName,
  tasks,
}: {
  businessId: string;
  businessName: string;
  tasks: OnboardingTask[];
}) {
  const completedCount = tasks.filter((task) => task.completed).length;
  const progress = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <Card variant="dashboard" className="min-w-0">
      <CardHeader className="flex min-w-0 items-center justify-between gap-2">
        <CardTitle className="min-w-0">
          <Link
            href={`/business/${businessId}/analytics`}
            title={businessName}
            className="group/title inline-flex max-w-full items-center gap-1.5 rounded-sm text-base leading-5 tracking-tight massic-focus"
          >
            <span className="truncate">{businessName}</span>
            <ArrowUpRight
              className="size-3 shrink-0 text-muted-foreground group-hover/title:text-foreground group-focus-visible/title:text-foreground motion-safe:transition-transform motion-safe:group-hover/title:translate-x-0.5 motion-safe:group-hover/title:-translate-y-0.5"
              aria-hidden
            />
          </Link>
        </CardTitle>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {progress}% complete
        </span>
      </CardHeader>

      <CardContent>
        <ol role="list">
          {tasks.map((task, index) => (
            <li
              key={task.id}
              className={cn(
                "relative not-last:pb-2 not-last:before:pointer-events-none not-last:before:absolute not-last:before:top-3.5 not-last:before:-bottom-3.5 not-last:before:left-4 not-last:before:z-10 not-last:before:w-px",
                task.completed && tasks[index + 1]?.completed
                  ? "not-last:before:bg-general-primary/35"
                  : "not-last:before:bg-border"
              )}
            >
              <Link
                href={task.action === "profile" ? `/business/${businessId}/profile` : "/settings"}
                className="group/step flex min-h-10 items-start gap-2 rounded-(--massic-radius-control) px-2 py-1 text-sm hover:bg-muted/60 active:bg-muted motion-safe:transition-colors massic-focus"
              >
                <span
                  aria-hidden
                  className={cn(
                    "relative z-20 mt-0.5 grid size-4 shrink-0 place-items-center rounded-full",
                    task.completed
                      ? "bg-general-primary text-white"
                      : "border border-muted-foreground/55 bg-card group-hover/step:border-foreground group-focus-visible/step:border-foreground"
                  )}
                >
                  {task.completed && <Check className="size-3" />}
                </span>
                <span className="sr-only">{task.completed ? "Completed" : "Pending"}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-[13px] leading-4", !task.completed && "font-medium")}>{task.title}</span>
                  <span className="block text-xs leading-4 text-muted-foreground">{task.description}</span>
                </span>
                <ChevronRight
                  className="size-3.5 shrink-0 self-center text-general-muted-foreground group-hover/step:text-foreground group-focus-visible/step:text-foreground motion-safe:transition-[color,transform] motion-safe:group-hover/step:translate-x-0.5 motion-safe:group-focus-visible/step:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
