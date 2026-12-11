"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { normalizeDomainForFavicon } from "@/utils/utils";
import { StatsBadge } from "@/components/molecules/analytics";
import {
	MiniAreaChart,
	type PreviewGraph,
	type HomeTimePeriodValue,
} from "@/components/molecules/home/MiniAreaChart";
import {
	HoverCard,
	HoverCardTrigger,
	HoverCardContent,
} from "@/components/ui/hover-card";
import type {
	HealthStatusRow,
} from "@/hooks/use-health-status";
import {
	HEALTH_LABEL,
	HealthDailyMetrics,
	HealthSignalPill,
	HealthTrendIndicator,
	healthTooltipNarrativeBlock,
} from "./health-signal-ui";
import { HealthStreakSheet } from "./HealthStreakSheet";

function HealthTooltipBody({ s }: { s: HealthStatusRow }) {
	const color = s.health_color;
	const hasAny = s.recent_leads != null || s.recent_traffic != null;
	const narrative =
		color && color !== "gray"
			? healthTooltipNarrativeBlock(color, s.confidence ?? "medium")
			: null;

	return (
		<div className="w-56 space-y-2 py-0.5">
			<div className="flex items-center justify-between gap-2">
				<span className="text-[11px] font-medium text-foreground">
					{color ? HEALTH_LABEL[color] : "Insufficient data"}
					{healthStatusStreakLabel(s)}
				</span>
				<span className="text-[10px] text-muted-foreground shrink-0">14d vs prior 14d</span>
			</div>

			{narrative && (
				<p className="text-[10px] leading-snug text-muted-foreground">
					{narrative.subtitle}
				</p>
			)}

			{color === "gray" && (
				<p className="text-[10px] leading-snug text-muted-foreground">
					{s.reason_text ?? "Insufficient data to score"}
				</p>
			)}

			{hasAny && (
				<div className="space-y-1.5 pt-2">
					<HealthDailyMetrics status={s} />
				</div>
			)}

			{narrative && (
				<div className="pt-1.5 space-y-1">
					<p className="text-[10px] text-muted-foreground leading-snug">
						{narrative.footer}
					</p>
					{s.is_stale && (
						<span className="text-[10px] text-amber-600">Stale data</span>
					)}
				</div>
			)}

			{color === "gray" && s.is_stale && (
				<div className="pt-1.5">
					<span className="text-[10px] text-amber-600">Stale data</span>
				</div>
			)}

		</div>
	);
}

function healthStatusStreakLabel(status: HealthStatusRow) {
	const days = status.current_streak?.days;
	if (!days) return "";
	return ` · ${days}-day streak`;
}

// ─── Health badge wrapped in a metrics tooltip ─────────────────────────────────

function HealthBadge({
	healthStatus,
	businessId,
	businessName,
}: {
	healthStatus: HealthStatusRow;
	businessId: string;
	businessName: string;
}) {
	const [sheetOpen, setSheetOpen] = useState(false);
	const color = healthStatus.health_color;
	if (!color) return null;

	const label = HEALTH_LABEL[color];

	return (
		<div
			className="shrink-0"
			onClick={(event: MouseEvent<HTMLDivElement>) => event.stopPropagation()}
			onPointerDown={event => {
				// Sheet portals still bubble through this React tree. Only isolate
				// pointer events that originated inside the visible badge itself.
				if (event.currentTarget.contains(event.target as Node)) {
					event.stopPropagation();
				}
			}}
		>
			<HoverCard openDelay={150} closeDelay={80}>
				<HoverCardTrigger asChild>
					<button
						type="button"
						className="group flex shrink-0 cursor-pointer select-none items-center gap-1.5 rounded-(--massic-radius-control) focus-visible:outline-none massic-focus"
						aria-label={`${label}${healthStatusStreakLabel(healthStatus)}. Open daily details`}
						aria-haspopup="dialog"
						aria-expanded={sheetOpen}
						onClick={(event: MouseEvent<HTMLButtonElement>) => {
							event.stopPropagation();
							setSheetOpen(true);
						}}
					>
						<HealthSignalPill
							color={color}
							streakDays={healthStatus.current_streak?.days}
							className="transition-[filter] group-hover:brightness-95"
						/>
						<HealthTrendIndicator trend={healthStatus.trend_arrow} />
					</button>
				</HoverCardTrigger>

				<HoverCardContent
					side="bottom"
					align="end"
					sideOffset={6}
					className="min-w-[232px] max-w-[280px]"
				>
					<HealthTooltipBody s={healthStatus} />
				</HoverCardContent>
			</HoverCard>
			<HealthStreakSheet
				businessId={businessId}
				businessName={businessName}
				status={healthStatus}
				open={sheetOpen}
				onOpenChange={setSheetOpen}
			/>
		</div>
	);
}

type PreviewStats = {
	Total?: string | number;
	Trend?: "up" | "down" | string;
	Diff?: string | number;
};

function formatTotal(value: string | number | undefined) {
	if (value === undefined || value === null) return "—";
	return String(value);
}

function parsePercent(
	diff: string | number | undefined,
	trend: string | undefined,
): number {
	if (diff === undefined || diff === null) return 0;
	const raw =
		typeof diff === "number"
			? diff
			: Number(String(diff).replace(/[^0-9.]/g, ""));
	if (!Number.isFinite(raw)) return 0;
	return (trend || "").toLowerCase() === "down" ? -raw : raw;
}

const FAVICON_URL = "https://www.google.com/s2/favicons?domain=";

interface BusinessIconProps {
	website?: string;
	name?: string;
}

function BusinessIcon({ website, name }: BusinessIconProps) {
	const [imgError, setImgError] = useState(false);
	const fallbackInitial = name?.charAt(0).toUpperCase() || "B";

	const normalizedDomain = normalizeDomainForFavicon(website);

	if (!normalizedDomain || imgError) {
		return (
			<div className="flex size-7 shrink-0 items-center justify-center rounded-(--massic-radius-control) bg-card text-xs font-medium text-foreground" aria-hidden>
				{fallbackInitial}
			</div>
		);
	}

	return (
		<div className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-(--massic-radius-control) bg-card" aria-hidden>
			<img
				src={`${FAVICON_URL}${normalizedDomain}`}
				alt=""
				width={16}
				height={16}
				className="size-4 object-contain"
				onError={() => setImgError(true)}
			/>
		</div>
	);
}

function normalizeUrlDomain(input: string) {
	const raw = input.trim().toLowerCase().replace(/^sc-domain:/, "");
	if (!raw) return "";
	try {
		const withProto = raw.startsWith("http") ? raw : `https://${raw}`;
		const url = new URL(withProto);
		return url.hostname.replace(/^www\./, "");
	} catch {
		return (
			raw
				.replace(/^https?:\/\//, "")
				.replace(/^www\./, "")
				.split("/")[0] || raw
		);
	}
}

export function BusinessPreviewCard({
	name,
	businessId,
	url,
	graph,
	impressions,
	clicks,
	goals,
	isGa4Connected,
	period,
	healthStatus,
	onConnectGoogle,
	onClick,
}: {
	name?: string;
	businessId?: string;
	url?: string;
	graph?: PreviewGraph;
	impressions?: PreviewStats;
	clicks?: PreviewStats;
	goals?: PreviewStats;
	isGa4Connected?: boolean;
	period?: HomeTimePeriodValue;
	healthStatus?: HealthStatusRow;
	onConnectGoogle?: () => void;
	onClick?: () => void;
}) {
	const showConnectAnalytics = isGa4Connected !== true;
	const showConnectGoogle =
		Object.keys(clicks || {}).length === 0 ||
		Object.keys(impressions || {}).length === 0;

	if (showConnectGoogle) return null;

	const title = name || normalizeUrlDomain(url || "");
	const href = businessId
		? `/business/${businessId}/analytics`
		: url && (url.startsWith("http") ? url : `https://${url}`);

	return (
		<Card variant="dashboard" onClick={onClick} className="h-full min-w-0 cursor-pointer gap-5">
			<CardHeader className="flex min-w-0 items-center justify-between gap-4">
				<div className="flex min-w-0 max-w-full items-center gap-2">
					<BusinessIcon website={url} name={title} />
					<CardTitle className="min-w-0">
						{href ? (
							<Link
								href={href}
								target={businessId ? undefined : "_blank"}
								rel={businessId ? undefined : "noopener noreferrer"}
								onClick={(event) => event.stopPropagation()}
								className="flex min-w-0 items-center gap-1.5 rounded-sm text-sm leading-5 massic-focus"
								title={title}
							>
								<span className="min-w-0 truncate">{title}</span>
								<ArrowUpRight className="size-3 shrink-0 text-general-muted-foreground group-hover/card:text-foreground motion-safe:transition motion-safe:group-hover/card:translate-x-0.5 motion-safe:group-hover/card:-translate-y-0.5" aria-hidden />
							</Link>
						) : (
							<span className="block truncate text-sm leading-5" title={title}>{title}</span>
						)}
					</CardTitle>
				</div>
				{healthStatus && businessId && (
					<HealthBadge healthStatus={healthStatus} businessId={businessId} businessName={title} />
				)}
			</CardHeader>

			<CardContent className="mt-auto gap-4">
				{showConnectAnalytics && (
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={(event) => {
							event.stopPropagation();
							onConnectGoogle?.();
						}}
					>
						<AlertTriangle className="text-destructive" aria-hidden />
						Connect Google Analytics
						<ArrowRight aria-hidden />
					</Button>
				)}
				<dl className="grid grid-cols-3 gap-3">
					{[
						{ label: "Impressions", stats: impressions },
						{ label: "Clicks", stats: clicks },
						{ label: "Goals", stats: goals },
					].map(({ label, stats }) => (
						<div className="min-w-0" key={label}>
							<dt className="text-xs text-general-muted-foreground">{label}</dt>
							<dd className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 break-words">
								<span className="max-w-full text-base leading-5 font-medium tracking-tight tabular-nums">{formatTotal(stats?.Total)}</span>
								{stats?.Diff != null && (
									<StatsBadge
										value={parsePercent(stats.Diff, stats.Trend)}
										variant="plain"
										className="shrink-0 whitespace-nowrap tabular-nums"
									/>
								)}
							</dd>
						</div>
					))}
				</dl>
				<MiniAreaChart graph={graph} period={period} />
			</CardContent>
		</Card>
	);
}
