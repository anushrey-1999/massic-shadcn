"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { GoogleIcon } from "./GoogleIcon";
import { PRODUCT_CONFIG } from "@/config/access-request";
import {
  useContributorStatus,
  useExecuteContributorGrant,
  useSelectContributorAssets,
  useVerifyContributorManualStep,
} from "@/hooks/use-access-request-flow";
import { getBaseURLByPlatform } from "@/hooks/use-api";
import type { AccessCheck, GbpInviteResult, Product } from "@/types/access-request";
import { cn } from "@/lib/utils";
import { getSearchConsoleUsersUrl } from "@/utils/google-search-console";
import { ProductIcon } from "./ProductIcon";

interface ContributorAccessWizardProps {
  token: string;
  sessionToken: string;
}

type Asset = Record<string, unknown>;

const GBP_GRANTABLE_ROLES = new Set(["PRIMARY_OWNER", "OWNER"]);
const GBP_GRANTABLE_PERMISSION_LEVELS = new Set(["OWNER_LEVEL"]);

const VISIBLE_SCROLLBAR_CLASS =
  "[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 hover:[&::-webkit-scrollbar-thumb]:bg-gray-400";
const VISIBLE_SCROLLBAR_STYLE: React.CSSProperties = {
  scrollbarColor: "#d1d5db transparent",
  scrollbarWidth: "thin",
};

function TruncatedText({ text, className }: { text?: string | null; className?: string }) {
  if (!text) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("truncate", className)}>{text}</span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}

const STATUS_COPY: Record<string, { label: string; className: string }> = {
  connected: { label: "Connected", className: "border-green-200 bg-green-50 text-green-700" },
  can_grant: { label: "Can grant", className: "border-blue-200 bg-blue-50 text-blue-700" },
  multiple_possible_matches: { label: "Needs review", className: "border-violet-200 bg-violet-50 text-violet-700" },
  manual_review: { label: "Needs review", className: "border-amber-200 bg-amber-50 text-amber-700" },
  manual_match_selected: { label: "Selected manually", className: "border-violet-200 bg-violet-50 text-violet-700" },
  partial_access: { label: "Needs higher access", className: "border-amber-200 bg-amber-50 text-amber-700" },
  viewer_only: { label: "Needs higher access", className: "border-amber-200 bg-amber-50 text-amber-700" },
  no_access_found: { label: "No access here", className: "border-gray-200 bg-gray-50 text-gray-500" },
  failed: { label: "Needs retry", className: "border-red-200 bg-red-50 text-red-700" },
  pending_acceptance: { label: "Awaiting acceptance", className: "border-blue-200 bg-blue-50 text-blue-700" },
  partial_invite: { label: "Some invitations need retry", className: "border-amber-200 bg-amber-50 text-amber-700" },
  pending: { label: "Not checked", className: "border-gray-200 bg-gray-50 text-gray-600" },
};

function statusCopy(status?: string) {
  return STATUS_COPY[status || "pending"] || STATUS_COPY.pending;
}

function assetLabel(asset: Asset) {
  return (
    (asset.displayName as string) ||
    (asset.name as string) ||
    (asset.siteUrl as string) ||
    (asset.title as string) ||
    (asset.location as string) ||
    (asset.locationId as string) ||
    (asset.publicId as string) ||
    (asset.id as string) ||
    "Unknown asset"
  );
}

function assetSubtext(asset: Asset) {
  const parts = [
    asset.accountDisplayName || asset.accountName,
    asset.websiteUri,
    asset.location,
    asset.permissionLevel,
    asset.role,
    asset.publicId,
  ].filter(Boolean);
  return parts.join(" · ");
}

const GBP_INVITE_COPY = {
  invited: { label: "Invite sent", className: "border-green-200 bg-green-50 text-green-700" },
  already_invited: { label: "Already invited", className: "border-blue-200 bg-blue-50 text-blue-700" },
  failed: { label: "Invite failed", className: "border-red-200 bg-red-50 text-red-700" },
};

function gbpAddress(asset: Asset) {
  const address = asset.storefrontAddress as {
    addressLines?: string[]; locality?: string; administrativeArea?: string; postalCode?: string;
  } | null | undefined;
  if (!address) return "";
  return [...(address.addressLines || []), address.locality,
    [address.administrativeArea, address.postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

function GbpMapsLink({ asset }: { asset: Asset }) {
  const mapsUri = (asset.metadata as { mapsUri?: string } | undefined)?.mapsUri;
  if (!mapsUri || !/^https:\/\/(?:maps\.google\.com\/maps(?:[/?]|$)|www\.google\.com\/maps(?:[/?]|$))/.test(mapsUri)) {
    return null;
  }
  return (
    <a href={mapsUri} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-2">
      View location on Google Maps <ExternalLink className="h-3 w-3" aria-hidden="true" />
    </a>
  );
}

function gbpAccountLabel(asset: Asset) {
  return String(asset.accountName || asset.accountDisplayName || asset.account || "Google Business Profile account");
}

function groupGbpAssets(assets: Asset[]) {
  const groups = new Map<string, { label: string; assets: Asset[] }>();
  for (const asset of assets) {
    const key = String(asset.account || asset.accountId || "unknown");
    const current = groups.get(key);
    if (current) {
      current.assets.push(asset);
    } else {
      groups.set(key, { label: gbpAccountLabel(asset), assets: [asset] });
    }
  }
  return Array.from(groups.entries())
    .map(([key, group]) => ({ key, ...group }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
}

function assetKey(asset: Asset) {
  return String(asset.id || asset.path || asset.siteUrl || asset.location || asset.locationId || JSON.stringify(asset));
}

function gscResourceId(asset: Asset) {
  return String(asset.siteUrl || asset.id || asset.path || assetKey(asset));
}

function getEffectiveGbpRole(asset: Asset): string | null {
  const role = typeof asset.role === "string" && asset.role ? asset.role : null;
  if (role) return role;

  const permissionLevel = typeof asset.permissionLevel === "string" && asset.permissionLevel ? asset.permissionLevel : null;
  // PermissionLevel only has two values (OWNER_LEVEL / MEMBER_LEVEL) and can't
  // distinguish Primary Owner from a regular Owner, so don't overclaim "Primary".
  if (permissionLevel === "OWNER_LEVEL") return "OWNER";
  if (permissionLevel === "MEMBER_LEVEL") return "MANAGER";
  return permissionLevel;
}

function isGbpGrantable(asset: Asset) {
  const role = typeof asset.role === "string" ? asset.role : null;
  if (role && GBP_GRANTABLE_ROLES.has(role)) return true;

  const permissionLevel = typeof asset.permissionLevel === "string" ? asset.permissionLevel : null;
  return Boolean(permissionLevel && GBP_GRANTABLE_PERMISSION_LEVELS.has(permissionLevel));
}

function formatRole(role: unknown) {
  if (typeof role !== "string" || !role) return "Unknown";
  return role
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

function getPermissionDisabledReason(product: Product | null | undefined, asset: Asset) {
  if (product === "gbp") {
    if (isGbpGrantable(asset)) return null;
    const role = getEffectiveGbpRole(asset);
    if (role) return `You have access, but only an Owner can add Massic. Your access: ${formatRole(role)}.`;
    return "We could not confirm your access level. Please forward this link to an Owner.";
  }

  if (product === "gsc") {
    const permissionLevel = typeof asset.permissionLevel === "string" ? asset.permissionLevel : null;
    if (!permissionLevel || permissionLevel === "siteOwner") return null;
    return `You can view Search Console, but only an Owner can add Massic. Your access: ${formatRole(permissionLevel)}.`;
  }

  if (product === "ga4") {
    const permissionLevel = typeof asset.permissionLevel === "string" ? asset.permissionLevel : null;
    if (permissionLevel === "admin") return null;
    // Unlike GSC above, an unconfirmed (null) role is also blocked here -
    // only an Administrator can manage GA4 user access, and we can only
    // positively confirm that role, never assume it.
    return permissionLevel
      ? `You have access, but only an Administrator can add Massic. Your access: ${formatRole(permissionLevel)}.`
      : "We could not confirm you're an Administrator on this Google Analytics property. Only Administrators can add Massic.";
  }

  return null;
}

function getAssetDisabledReason(
  product: Product | null | undefined,
  asset: Asset,
  connectedAssetKeys?: Set<string>
) {
  const permissionDisabledReason = getPermissionDisabledReason(product, asset);
  if (permissionDisabledReason) return permissionDisabledReason;

  if (connectedAssetKeys?.has(assetKey(asset))) {
    return "Already connected.";
  }

  return null;
}

function groupedAssets(check?: AccessCheck) {
  const discovered = check?.discoveredAssets || {};
  return {
    matchedAssets: ((discovered.matchedAssets as Asset[] | undefined) || []),
    otherAssets: ((discovered.otherAssets as Asset[] | undefined) || []),
    autoSelectedAssetIds: ((discovered.autoSelectedAssetIds as string[] | undefined) || []),
  };
}

function getConnectedAssetKeys(check?: AccessCheck) {
  if (check?.status !== "connected") return new Set<string>();
  return new Set(((check.selectedAssets as Asset[] | null | undefined) || []).map(assetKey));
}

function mergeAssetKeySets(...sets: Set<string>[]) {
  return new Set(sets.flatMap((set) => [...set]));
}

// Enabled (grantable) assets first, disabled ones below - within each of
// those two groups, alphabetical by display name. GBP grouping (groupGbpAssets)
// is applied on top of this and preserves this relative order within each
// account group, since it only partitions the already-sorted array by key.
function sortAssetsByGrantability(
  assets: Asset[],
  product: Product | null | undefined,
  connectedAssetKeys: Set<string>
) {
  return [...assets].sort((a, b) => {
    const aDisabled = Boolean(getAssetDisabledReason(product, a, connectedAssetKeys));
    const bDisabled = Boolean(getAssetDisabledReason(product, b, connectedAssetKeys));
    if (aDisabled !== bDisabled) return aDisabled ? 1 : -1;
    return assetLabel(a).localeCompare(assetLabel(b), undefined, { sensitivity: "base" });
  });
}

function AssetRow({
  asset,
  checked,
  disabledReason,
  isConnectedAsset = false,
  inviteStatus,
  onToggle,
  product,
}: {
  asset: Asset;
  checked: boolean;
  disabledReason?: string | null;
  isConnectedAsset?: boolean;
  inviteStatus?: GbpInviteResult["inviteStatus"];
  onToggle: () => void;
  product?: Product | null;
}) {
  const isMatched = asset.matchStatus === "auto_match";
  const isManual = asset.matchStatus === "manual_selected";
  const disabled = Boolean(disabledReason);
  const gbpRole = product === "gbp" ? getEffectiveGbpRole(asset) : null;
  const address = product === "gbp" ? gbpAddress(asset) : "";
  const subtext = product === "gbp" ? address : assetSubtext(asset);

  return (
    <div>
      <label
        className={cn(
          "flex items-start gap-3 p-3",
          disabled ? "cursor-not-allowed bg-gray-50 opacity-70" : "cursor-pointer"
        )}
        title={disabledReason || undefined}
      >
        <Checkbox
          checked={checked}
          disabled={disabled}
          onCheckedChange={onToggle}
        />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-wrap items-center gap-2">
            <TruncatedText text={assetLabel(asset)} className="max-w-[280px] text-sm font-medium text-gray-900" />
            {isConnectedAsset && (
              <Badge variant="outline" className="border-green-200 bg-green-50 text-[10px] text-green-700">
                Connected
              </Badge>
            )}
            {inviteStatus && <Badge variant="outline" className={GBP_INVITE_COPY[inviteStatus].className}>{GBP_INVITE_COPY[inviteStatus].label}</Badge>}
            {!inviteStatus && !isConnectedAsset && isMatched && (
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px]",
                  disabled
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-blue-200 bg-blue-50 text-blue-700"
                )}
              >
                {disabled ? "Needs higher access" : "Can grant"}
              </Badge>
            )}
            {!inviteStatus && !isConnectedAsset && isManual && (
              <Badge variant="outline" className="border-violet-200 bg-violet-50 text-[10px] text-violet-700">
                Selected manually
              </Badge>
            )}
            {!inviteStatus && !isConnectedAsset && !isMatched && !isManual && (
              <Badge variant="outline" className="border-gray-200 bg-gray-50 text-[10px] text-gray-500">
                Not matched
              </Badge>
            )}
            {gbpRole && (
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px]",
                  isGbpGrantable(asset)
                    ? "border-green-200 bg-green-50 text-green-700"
                    : "border-gray-200 bg-gray-100 text-gray-600"
                )}
              >
                {formatRole(gbpRole)}
              </Badge>
            )}
          </span>
          {subtext && <span className="block text-xs text-gray-500">{subtext}</span>}
          {disabledReason && (!inviteStatus || inviteStatus === "failed") && (
            <span className="mt-1 block text-xs text-gray-500">{disabledReason}</span>
          )}
        </span>
      </label>
      {product === "gbp" && !address && (
        <div className="-mt-2 pb-3 pl-9"><GbpMapsLink asset={asset} /></div>
      )}
    </div>
  );
}

function AssetList({
  assets,
  product,
  selected,
  disabledConnectedAssetKeys,
  inviteResults,
  onToggle,
}: {
  assets: Asset[];
  product: Product;
  selected: Set<string>;
  disabledConnectedAssetKeys: Set<string>;
  inviteResults: Map<string, GbpInviteResult>;
  onToggle: (asset: Asset) => void;
}) {
  const renderAsset = (asset: Asset) => {
    const inviteStatus = inviteResults.get(assetKey(asset))?.inviteStatus;
    const hasInvitation = inviteStatus === "invited" || inviteStatus === "already_invited";
    return (
      <AssetRow
        key={assetKey(asset)}
        asset={asset}
        checked={hasInvitation || selected.has(assetKey(asset)) || disabledConnectedAssetKeys.has(assetKey(asset))}
        disabledReason={hasInvitation ? GBP_INVITE_COPY[inviteStatus].label : getAssetDisabledReason(product, asset, disabledConnectedAssetKeys)}
        isConnectedAsset={disabledConnectedAssetKeys.has(assetKey(asset))}
        inviteStatus={inviteStatus}
        onToggle={() => onToggle(asset)}
        product={product}
      />
    );
  };

  if (product !== "gbp") {
    return <>{assets.map(renderAsset)}</>;
  }

  return (
    <>
      {groupGbpAssets(assets).map((group) => (
        <div key={group.key} className="divide-y divide-gray-100">
          <div className="bg-gray-50 px-3 py-2">
            <p className="truncate text-xs font-semibold text-gray-700">{group.label}</p>
            <p className="text-[11px] text-gray-400">
              {group.assets.length} location{group.assets.length === 1 ? "" : "s"}
            </p>
          </div>
          {group.assets.map(renderAsset)}
        </div>
      ))}
    </>
  );
}

export function ContributorAccessWizard({ token, sessionToken }: ContributorAccessWizardProps) {
  const { data, isLoading, isError, refetch } = useContributorStatus(token, sessionToken);
  const selectAssets = useSelectContributorAssets(token, sessionToken);
  const executeGrant = useExecuteContributorGrant(token, sessionToken);
  const verifyManual = useVerifyContributorManualStep(token, sessionToken);
  const products = data?.request.products || [];
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [selectedByProduct, setSelectedByProduct] = useState<Record<string, Set<string>>>({});
  const [instructionsFor, setInstructionsFor] = useState<Product | null>(null);
  const [gscLinkOpened, setGscLinkOpened] = useState(false);
  const [gscVerificationMessage, setGscVerificationMessage] = useState<string | null>(null);
  const [isSilentVerifyingGsc, setIsSilentVerifyingGsc] = useState(false);
  const gscVerifyInFlightRef = useRef(false);
  const gscInitialVerifyKeyRef = useRef<string | null>(null);
  const successToastShownRef = useRef<Set<Product>>(new Set());
  const gscInstructionsRef = useRef<HTMLDivElement>(null);

  const checksByProduct = useMemo(() => {
    const map = new Map<Product, AccessCheck>();
    for (const check of data?.checks || []) map.set(check.systemType, check);
    return map;
  }, [data?.checks]);

  const active = activeProduct || products[0];
  const activeCheck = active ? checksByProduct.get(active) : undefined;
  const activeAggregate = active ? data?.aggregate?.[active] : undefined;
  const gbpInviteResults = useMemo(
    () => new Map((activeAggregate?.inviteResults || []).map(result => [assetKey(result), result])),
    [activeAggregate?.inviteResults]
  );
  const currentContributorId = data?.contributor?.id;
  const connectedAssetKeys = useMemo(() => getConnectedAssetKeys(activeCheck), [activeCheck]);
  const { matchedAssets: rawMatchedAssets, otherAssets: rawOtherAssets, autoSelectedAssetIds } = groupedAssets(activeCheck);
  // Aggregate status can be "connected" because a *different* contributor
  // already granted this product - only the specific asset(s) recorded on
  // that grant/check are actually connected, never every asset this
  // contributor's own discovery happens to name/domain-match (a business can
  // have several GBP locations, or GA4 properties, sharing the same name).
  const aggregateConnectedAssetKeys = useMemo(
    () => new Set(((activeAggregate?.connectedAssets as Asset[] | null | undefined) || []).map(assetKey)),
    [activeAggregate?.connectedAssets]
  );
  const disabledConnectedAssetKeys = useMemo(
    () => mergeAssetKeySets(connectedAssetKeys, aggregateConnectedAssetKeys),
    [aggregateConnectedAssetKeys, connectedAssetKeys]
  );
  const matchedAssets = useMemo(
    () => sortAssetsByGrantability(rawMatchedAssets, active, disabledConnectedAssetKeys),
    [rawMatchedAssets, active, disabledConnectedAssetKeys]
  );
  const otherAssets = useMemo(
    () => sortAssetsByGrantability(rawOtherAssets, active, disabledConnectedAssetKeys),
    [rawOtherAssets, active, disabledConnectedAssetKeys]
  );
  const selected = selectedByProduct[active || ""] || new Set<string>();
  const allVisibleAssets = [...matchedAssets, ...otherAssets];
  const selectableAssets = allVisibleAssets.filter((asset) => {
    const invite = gbpInviteResults.get(assetKey(asset));
    return (!invite || invite.inviteStatus === "failed") && !getAssetDisabledReason(active, asset, disabledConnectedAssetKeys);
  });
  const selectedAssets = selectableAssets.filter((asset) => selected.has(assetKey(asset)));
  const selectedAssetsKey = selectedAssets.map(assetKey).join("|");
  const hasAnyAccess = matchedAssets.length + otherAssets.length > 0;
  const checkedAccount = data?.contributor?.googleAccountEmail;
  const agencyEmail = data?.request.agencyEmail || "the agency";
  const website = data?.request.websiteUrl?.replace(/^https?:\/\//, "").replace(/\/$/, "") || "this business";
  const isConnectedByCurrentContributor = activeCheck?.status === "connected";
  const isConnectedByAnyContributor = isConnectedByCurrentContributor || activeAggregate?.status === "connected";
  const isConnectedByAnotherContributor = Boolean(
    activeAggregate?.status === "connected" &&
    activeAggregate.contributorId &&
    activeAggregate.contributorId !== currentContributorId &&
    !isConnectedByCurrentContributor
  );
  const activeStatus = statusCopy(isConnectedByAnyContributor ? "connected" : activeCheck?.status);
  const activeProductLabel = active ? PRODUCT_CONFIG[active].label : "this product";
  const isGscInstructionActive = active === "gsc" && instructionsFor === "gsc";
  const needsGbpSelection = active === "gbp" && rawMatchedAssets.length > 1;

  useEffect(() => {
    if (!isGscInstructionActive) return;
    gscInstructionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [isGscInstructionActive]);

  useEffect(() => {
    if (!active || needsGbpSelection || autoSelectedAssetIds.length === 0 || selectedByProduct[active]) return;
    const selectableIds = new Set(selectableAssets.map(assetKey));
    setSelectedByProduct((prev) => ({
      ...prev,
      [active]: new Set(autoSelectedAssetIds.filter((id) => selectableIds.has(id))),
    }));
  }, [active, autoSelectedAssetIds, needsGbpSelection, selectableAssets, selectedByProduct]);

  const verifyGscAccess = useCallback(
    async ({ silent }: { silent: boolean }) => {
      if (!isGscInstructionActive || gscVerifyInFlightRef.current) return;

      gscVerifyInFlightRef.current = true;
      if (silent) {
        setIsSilentVerifyingGsc(true);
      } else {
        setGscVerificationMessage("Checking if Search Console is connected...");
      }

      try {
        const result = await verifyManual.mutateAsync({ product: "gsc" });

        if (result.verified) {
          setGscVerificationMessage(null);
          await refetch();
          setInstructionsFor(null);

          if (!successToastShownRef.current.has("gsc")) {
            successToastShownRef.current.add("gsc");
            toast.success("Search Console access connected.");
          }
          return;
        }

        if (!silent) {
          setGscVerificationMessage(result.message || "We could not verify access yet. Please confirm the correct email was added.");
        }
      } catch {
        if (!silent) {
          setGscVerificationMessage("We could not verify access yet. Please confirm the correct email was added.");
        }
      } finally {
        gscVerifyInFlightRef.current = false;
        setIsSilentVerifyingGsc(false);
      }
    },
    [isGscInstructionActive, refetch, verifyManual]
  );

  useEffect(() => {
    if (!isGscInstructionActive) return;
    if (gscInitialVerifyKeyRef.current === selectedAssetsKey) return;
    gscInitialVerifyKeyRef.current = selectedAssetsKey;
    void verifyGscAccess({ silent: true });
  }, [isGscInstructionActive, selectedAssetsKey, verifyGscAccess]);

  useEffect(() => {
    if (!isGscInstructionActive) return;

    function verifyWhenVisible() {
      if (document.visibilityState === "visible") {
        void verifyGscAccess({ silent: true });
      }
    }

    window.addEventListener("focus", verifyWhenVisible);
    document.addEventListener("visibilitychange", verifyWhenVisible);

    return () => {
      window.removeEventListener("focus", verifyWhenVisible);
      document.removeEventListener("visibilitychange", verifyWhenVisible);
    };
  }, [isGscInstructionActive, verifyGscAccess]);

  function toggleAsset(asset: Asset) {
    if (!active || selectAssets.isPending || executeGrant.isPending) return;
    const key = assetKey(asset);
    if (!selectableAssets.some(item => assetKey(item) === key)) return;
    setSelectedByProduct((prev) => {
      const next = new Set(prev[active] || []);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return { ...prev, [active]: next };
    });
  }

  async function handleGrant() {
    if (!active || selectAssets.isPending || executeGrant.isPending) return;
    if (selectedAssets.length === 0) return;
    try {
      await selectAssets.mutateAsync({ product: active, selectedAssets });
      if (active === "gsc") {
        setGscLinkOpened(false);
        setGscVerificationMessage(
          `Please jump over to Search Console to add ${website}. Once you're done, head back here—our system will automatically detect the changes and complete the setup!`
        );
        setInstructionsFor(active);
        return;
      }
      await executeGrant.mutateAsync({
        product: active,
        ...(active === "gbp" && { selectedAssetIds: selectedAssets.map(assetKey) }),
      });
      await refetch();

      if (active === "gbp") return;

      if (!successToastShownRef.current.has(active)) {
        successToastShownRef.current.add(active);
        toast.success(`${PRODUCT_CONFIG[active].shortLabel} access connected.`);
      }
    } catch (error) {
      // Surface backend grant failures (e.g. the grant-time permission
      // preflight blocking a non-owner role on a specific location) as a
      // toast instead of letting them bubble up as an unhandled rejection.
      await refetch();
      toast.error(active === "gbp"
        ? "We couldn’t finish sending invitations. Check the location results and try again."
        : error instanceof Error ? error.message : `Could not grant ${PRODUCT_CONFIG[active].shortLabel} access. Please try again.`);
    }
  }

  async function handleVerifyManual() {
    if (active !== "gsc") return;
    await verifyGscAccess({ silent: false });
  }

  function tryAnotherAccount() {
    const baseUrl = getBaseURLByPlatform("node");
    window.location.href = `${baseUrl}/access-request/auth/google/start?token=${token}&c=${encodeURIComponent(sessionToken)}`;
  }

  const selectedHasUnmatched = selectedAssets.some(
    (asset) => !matchedAssets.some((matchedAsset) => assetKey(matchedAsset) === assetKey(asset))
  );
  const ctaLabel =
    active === "gbp" ? "Send invitations" : isConnectedByAnyContributor && selectedAssets.length === 0
    ? "Select access to continue"
    : isConnectedByAnyContributor
    ? "Grant more access"
    : activeCheck?.status === "manual_review" || selectedHasUnmatched
    ? "Use this item"
    : activeCheck?.status === "multiple_possible_matches"
    ? "Grant access"
        : active === "gsc"
          ? "Show instructions"
          : "Grant access";

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  }

  if (isError || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md">
          <CardContent className="p-6 text-center space-y-3">
            <AlertTriangle className="mx-auto h-8 w-8 text-red-600" />
            <p className="font-medium">We could not load your access check.</p>
            <Button variant="outline" onClick={() => refetch()}><RefreshCw className="h-4 w-4 mr-2" />Try again</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-gray-900">Help connect {website} to Massic</h1>
          <p className="text-sm text-gray-600">
            Checked account: <span className="font-mono font-medium">{checkedAccount}</span>
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          {products.map((product) => {
            const config = PRODUCT_CONFIG[product];
            const check = checksByProduct.get(product);
            const aggregate = data?.aggregate?.[product];
            const connectedByAnother = Boolean(
              aggregate?.status === "connected" &&
              aggregate.contributorId &&
              aggregate.contributorId !== data?.contributor?.id &&
              check?.status !== "connected"
            );
            const status = statusCopy(aggregate?.status === "connected" ? "connected" : check?.status);
            return (
              <button
                key={product}
                type="button"
                onClick={() => setActiveProduct(product)}
                className={cn(
                        "cursor-pointer rounded-lg border bg-white p-4 text-left transition",
                  active === product ? "border-general-primary shadow-sm" : "border-gray-200 hover:border-gray-300"
                )}
              >
                <div className="flex items-center gap-2">
                  <ProductIcon product={product} size={22} />
                  <span className="font-medium text-sm">{config.shortLabel}</span>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <Badge variant="outline" className={status.className}>{status.label}</Badge>
                  {connectedByAnother && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full text-green-700">
                          <Info className="h-3.5 w-3.5" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="top">Connected by another Google account.</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {active && (
          <Card>
            <CardContent className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ProductIcon product={active} size={28} />
                    <h2 className="text-xl font-semibold">{PRODUCT_CONFIG[active].label}</h2>
                  </div>
                  <p className="text-sm text-gray-600">{activeCheck?.message || "Checking this Google account."}</p>
                </div>
              {isConnectedByAnyContributor && <Check className="h-6 w-6 text-green-600" />}
                {activeCheck?.status === "failed" && <XCircle className="h-6 w-6 text-red-600" />}
              </div>

            <div className="space-y-4">
              {active === "gbp" && gbpInviteResults.size > 0 && (
                <section aria-live="polite" className="rounded-lg border border-border p-4">
                  <h3 className="text-sm font-medium">Invitation results</h3>
                  <ul className="mt-2 divide-y divide-border">
                    {[...gbpInviteResults.values()].map(result => {
                      const status = GBP_INVITE_COPY[result.inviteStatus];
                      const address = gbpAddress(result);
                      return (
                        <li key={assetKey(result)} className="flex flex-wrap items-start justify-between gap-2 py-2">
                          <div className="min-w-0 text-sm">
                            <p className="font-medium">{assetLabel(result)}</p>
                            {address ? <p className="text-xs text-muted-foreground">{address}</p> : <GbpMapsLink asset={result} />}
                            {result.inviteMessage && <p className="text-xs text-muted-foreground">{result.inviteMessage}</p>}
                          </div>
                          <Badge variant="outline" className={status.className}>{status.label}</Badge>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
              {isConnectedByAnyContributor && (
                <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100">
                      <Check className="h-5 w-5 text-green-700" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-green-900">Connected</p>
                        {isConnectedByAnotherContributor && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full text-green-700">
                                <Info className="h-3.5 w-3.5" />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="top">Connected by another Google account.</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                      <p className="text-sm text-green-700">
                        {isConnectedByAnotherContributor
                          ? `Access for ${activeProductLabel} is already connected by another Google account.`
                          : `Access has been connected for ${activeProductLabel} from this Google account.`}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!hasAnyAccess ? (
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
                <p className="text-sm font-medium">We could not find matching access in this Google account.</p>
                <p className="text-sm text-gray-600">
                  Switch to a different Google account, or forward this same link to the person who manages {PRODUCT_CONFIG[active].label}.
                </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={tryAnotherAccount}>
                      <GoogleIcon className="h-4 w-4 mr-2" />Switch Google account
                    </Button>
                  <Button variant="outline" onClick={() => navigator.clipboard.writeText(window.location.href.split("?")[0])}>
                    <Copy className="h-4 w-4 mr-2" />Copy link
                  </Button>
                </div>
                </div>
              ) : (
                <>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">Access found for {website}</p>
                    <p className="text-xs text-gray-600">
                      {needsGbpSelection ? "Select the locations you want to share." : "Massic found the following likely matches for this business."}
                    </p>
                  </div>
                  <Badge variant="outline" className={activeStatus.className}>{activeStatus.label}</Badge>
                </div>

                {matchedAssets.length > 0 ? (
                  <div
                    className={cn(
                      "max-h-[360px] divide-y overflow-y-auto rounded-md border border-gray-200 bg-white",
                      VISIBLE_SCROLLBAR_CLASS
                    )}
                    style={VISIBLE_SCROLLBAR_STYLE}
                  >
                    <AssetList
                      assets={matchedAssets}
                      product={active}
                      selected={selected}
                      disabledConnectedAssetKeys={disabledConnectedAssetKeys}
                      inviteResults={gbpInviteResults}
                      onToggle={toggleAsset}
                    />
                  </div>
                ) : (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm text-amber-800">
                      We could not match this website automatically. Select an item only if you recognize it as this business.
                    </p>
                  </div>
                )}

                  {otherAssets.length > 0 && matchedAssets.length === 0 && (
                    <div className="rounded-lg border border-gray-200 bg-white">
                      <div className="flex items-start justify-between gap-3 border-b border-gray-200 p-4">
                        <div>
                          <p className="text-sm font-medium text-gray-900">Other access found</p>
                          <p className="text-xs text-gray-600">
                            This Google account can access these items, but Massic could not confirm they belong to {website}.
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                          onClick={() => {
                            navigator.clipboard.writeText(window.location.href.split("?")[0]);
                            toast.success("Link copied to clipboard");
                          }}
                        >
                          <Copy className="mr-2 h-4 w-4" />
                          Copy link
                        </Button>
                      </div>
                      <div
                        className={cn("max-h-[360px] divide-y overflow-y-auto", VISIBLE_SCROLLBAR_CLASS)}
                        style={VISIBLE_SCROLLBAR_STYLE}
                      >
                        <AssetList
                          assets={otherAssets}
                          product={active}
                          selected={selected}
                          disabledConnectedAssetKeys={disabledConnectedAssetKeys}
                          inviteResults={gbpInviteResults}
                          onToggle={toggleAsset}
                        />
                      </div>
                    </div>
                  )}

                  {otherAssets.length > 0 && matchedAssets.length > 0 && (
                    <details className="group rounded-lg border border-gray-200 bg-white">
                      <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-medium">
                        Other items this Google account can access
                        <ChevronDown className="h-4 w-4 text-gray-500 transition-transform duration-200 group-open:rotate-180" />
                      </summary>
                      <div
                        className={cn("max-h-[360px] overflow-y-auto border-t border-gray-200", VISIBLE_SCROLLBAR_CLASS)}
                        style={VISIBLE_SCROLLBAR_STYLE}
                      >
                        <AssetList
                          assets={otherAssets}
                          product={active}
                          selected={selected}
                          disabledConnectedAssetKeys={disabledConnectedAssetKeys}
                          inviteResults={gbpInviteResults}
                          onToggle={toggleAsset}
                        />
                      </div>
                    </details>
                  )}

                  {selectedHasUnmatched && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                      Massic could not confirm this belongs to {website}. Continue only if you recognize it.
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={handleGrant}
                      disabled={selectedAssets.length === 0 || selectAssets.isPending || executeGrant.isPending}
                    >
                      {(selectAssets.isPending || executeGrant.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      {ctaLabel}
                    </Button>
                    <Button variant="outline" onClick={tryAnotherAccount}>
                      <GoogleIcon className="h-4 w-4 mr-2" />Switch Google account
                    </Button>
                </div>
                </>
              )}
            </div>

              {isGscInstructionActive && (
                <div ref={gscInstructionsRef} className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-3">
                  <p className="text-sm font-semibold text-blue-900">Manual Setup Required for Search Console</p>
                  <ul className="list-disc space-y-1.5 pl-5 text-sm text-blue-900">
                    <li>
                      Open <span className="font-semibold">Google Search Console</span> and select your website
                      property (<span className="font-semibold">{website}</span>) from the top-left dropdown.
                    </li>
                    <li>
                      Click on <span className="font-semibold">Settings</span> in the left-hand navigation menu.
                    </li>
                    <li>
                      Select <span className="font-semibold">Users and permissions</span>.
                    </li>
                    <li>
                      Click the <span className="font-semibold">Add user</span> button and enter:
                      <ul className="mt-1 list-disc space-y-1 pl-5">
                        <li>
                          <span className="font-semibold">Email:</span>{" "}
                          <span className="font-mono text-blue-700">{agencyEmail}</span>
                        </li>
                        <li>
                          <span className="font-semibold">Permission:</span>{" "}
                          <span className="font-mono text-green-700">Full</span>
                        </li>
                      </ul>
                    </li>
                  </ul>
                  <div className="flex flex-wrap gap-2">
                    {selectedAssets.map((asset) => {
                      const resourceId = gscResourceId(asset);

                      return (
                        <Button key={resourceId} asChild variant="outline">
                          <a
                            href={getSearchConsoleUsersUrl(resourceId)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              setGscLinkOpened(true);
                              setGscVerificationMessage(
                                "Head back here once you're done—our system will automatically detect the changes and complete the setup!"
                              );
                              navigator.clipboard?.writeText(agencyEmail).catch(() => undefined);
                            }}
                          >
                            <ExternalLink className="h-4 w-4 mr-2" />
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="max-w-[220px] truncate">Open {assetLabel(asset)}</span>
                              </TooltipTrigger>
                              <TooltipContent>Open {assetLabel(asset)}</TooltipContent>
                            </Tooltip>
                          </a>
                        </Button>
                      );
                    })}
                  </div>
                  {(isSilentVerifyingGsc || gscVerificationMessage) && (
                    <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs text-blue-800">
                      {isSilentVerifyingGsc && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />}
                      <span>
                        {isSilentVerifyingGsc
                          ? "Checking if Search Console is connected..."
                          : gscVerificationMessage}
                      </span>
                    </div>
                  )}
                  {gscLinkOpened && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-blue-900 hover:bg-blue-100"
                      onClick={handleVerifyManual}
                      disabled={verifyManual.isPending || isSilentVerifyingGsc}
                    >
                      {verifyManual.isPending && !isSilentVerifyingGsc && (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      )}
                      Check again
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
