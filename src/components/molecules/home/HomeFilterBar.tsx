"use client";

import { CalendarDays, ChevronDown, LayoutGrid, ListFilter, Search, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DashboardTagFilterMenu } from "@/components/molecules/home/DashboardTagFilterMenu";
import type { useDashboardTags } from "@/hooks/use-dashboard-tags";
import type { DashboardTagVisibilityController } from "@/hooks/use-dashboard-tag-visibility";
import type { BusinessProfile } from "@/store/business-store";

export const HOME_PERIODS = [
  { label: "7 Days", value: "7 days" },
  { label: "14 Days", value: "14 days" },
  { label: "28 Days", value: "28 days" },
  { label: "3 Months", value: "3 months" },
  { label: "6 Months", value: "6 months" },
  { label: "12 Months", value: "12 months" },
] as const;

export type HomePeriodValue = (typeof HOME_PERIODS)[number]["value"];

export const HOME_SIGNAL_FILTERS = [
  {
    value: "red",
    label: "Check",
    dotClassName: "[--filter-dot:#E24B4A]",
  },
  {
    value: "amber",
    label: "Dip",
    dotClassName: "[--filter-dot:#D88A10]",
  },
  {
    value: "gray",
    label: "No Signal",
    dotClassName: "[--filter-dot:#708091]",
  },
  {
    value: "green",
    label: "Strong",
    dotClassName: "[--filter-dot:#639922]",
  },
] as const;

export type HomeSignalFilterValue =
  (typeof HOME_SIGNAL_FILTERS)[number]["value"];

export type HomeSignalCounts = Record<HomeSignalFilterValue, number>;

type DashboardTagsController = ReturnType<typeof useDashboardTags>;

type HomeFilterBarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  period: HomePeriodValue;
  onPeriodChange: (value: HomePeriodValue) => void;
  signalsLoading: boolean;
  selectedSignals: HomeSignalFilterValue[];
  onSelectedSignalsChange: (value: HomeSignalFilterValue[]) => void;
  signalCounts: HomeSignalCounts;

  showActive: boolean;
  onShowActiveChange: (value: boolean) => void;
  showOnboarding: boolean;
  onShowOnboardingChange: (value: boolean) => void;

  tagVisibility: DashboardTagVisibilityController;

  profiles: BusinessProfile[];
  dashboardTags: DashboardTagsController;
};

type HomePeriodSelectorProps = {
  period: HomePeriodValue;
  onPeriodChange: (value: HomePeriodValue) => void;
};

function HomePeriodSelector({
  period,
  onPeriodChange,
}: HomePeriodSelectorProps) {
  const selectedPeriodLabel =
    HOME_PERIODS.find((option) => option.value === period)?.label ??
    HOME_PERIODS[3].label;

  return (
    <DropdownMenu animated>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="lg"
          aria-label="Time period"
          className="shrink-0"
        >
          <CalendarDays className="text-muted-foreground" aria-hidden />
          <span className="truncate">{selectedPeriodLabel}</span>
          <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className="min-w-[220px]"
      >
        <DropdownMenuRadioGroup
          value={period}
          onValueChange={(value) => {
            const option = HOME_PERIODS.find((item) => item.value === value);
            if (option) onPeriodChange(option.value);
          }}
        >
          {HOME_PERIODS.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function HomeFilterBar({
  search,
  onSearchChange,
  period,
  onPeriodChange,
  signalsLoading,
  selectedSignals,
  onSelectedSignalsChange,
  signalCounts,
  showActive,
  onShowActiveChange,
  showOnboarding,
  onShowOnboardingChange,
  tagVisibility,
  profiles,
  dashboardTags,
}: HomeFilterBarProps) {
  const selectedSignal = selectedSignals[0] ?? "all";
  const hasActiveFilters = selectedSignals.length > 0 || tagVisibility.activeTagFilterCount > 0;
  const selectedSections = [showActive && "Active", showOnboarding && "Onboarding"].filter(Boolean);

  const clearFilters = () => {
    onSelectedSignalsChange([]);
    tagVisibility.resetTagVisibility();
  };

  const selectSignal = (value: string) => {
    const signal = HOME_SIGNAL_FILTERS.find((option) => option.value === value);
    onSelectedSignalsChange(signal ? [signal.value] : []);
  };

  return (
    <div className="flex flex-col gap-3" role="group" aria-label="Dashboard filters">
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup size="lg" className="w-full sm:max-w-xs">
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search by business name"
            placeholder="Search businesses"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </InputGroup>
        <HomePeriodSelector period={period} onPeriodChange={onPeriodChange} />
        <DashboardTagFilterMenu
          tagVisibility={tagVisibility}
          profiles={profiles}
          dashboardTags={dashboardTags}
        />
        <DropdownMenu animated>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="lg"
              type="button"
              className="sm:ml-auto"
              aria-label={`View sections (${selectedSections.join(", ") || "none"})`}
            >
              <ListFilter className="text-muted-foreground" aria-hidden />
              View
              <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-40">
            <DropdownMenuLabel>Show sections</DropdownMenuLabel>
            <DropdownMenuCheckboxItem
              checked={showActive}
              onCheckedChange={(checked) => onShowActiveChange(checked === true)}
              onSelect={(event) => event.preventDefault()}
            >
              Active
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={showOnboarding}
              onCheckedChange={(checked) => onShowOnboardingChange(checked === true)}
              onSelect={(event) => event.preventDefault()}
            >
              Onboarding
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <ToggleGroup
          type="single"
          variant="filter"
          size="sm"
          spacing={2}
          className="max-w-full overflow-x-auto"
          aria-label="Signal filters"
          aria-busy={signalsLoading}
          value={selectedSignal}
          onValueChange={(value) => {
            if (value) selectSignal(value)
          }}
        >
          <ToggleGroupItem value="all">
            <LayoutGrid className="size-3.5" aria-hidden />
            All
          </ToggleGroupItem>
          {HOME_SIGNAL_FILTERS.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              className={option.dotClassName}
            >
              <span className="size-1.5 shrink-0 rounded-full bg-(--filter-dot)" aria-hidden />
              <span className="inline-flex items-center gap-1">
                <span>{option.label}</span>
                {!signalsLoading && (
                  <Badge variant="secondary" className="tabular-nums">
                    {signalCounts[option.value]}
                  </Badge>
                )}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" type="button" onClick={clearFilters}>
            <X aria-hidden />
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
