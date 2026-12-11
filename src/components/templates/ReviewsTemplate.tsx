"use client"

import React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import InfiniteScroll from "react-infinite-scroll-component"
import { PageHeader } from "@/components/molecules/PageHeader"
import { EntitlementsGuard } from "@/components/molecules/EntitlementsGuard"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ReviewsCard } from "@/components/molecules/ReviewsCard"
import { ReviewsCardSkeleton } from "@/components/molecules/ReviewsCardSkeleton"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { cn } from "@/lib/utils"
import { formatLocationLabel, gbpLocations } from "@/lib/business-locations"
import {
  ArrowDownUp,
  Check,
  Search,
  Sparkles,
  Star,
  MessageSquareText,
  Mail,
  Users,
  MapPin,
  Settings,
} from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { EmptyState } from "@/components/molecules/EmptyState"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ResponderSettingsModal } from "@/components/molecules/ResponderSettingsModal"
import { CustomersTableClient } from "@/components/organisms/ReviewsCustomersTable/customers-table-client"
import { CampaignsTableClient } from "@/components/organisms/ReviewsCampaignTable/campaigns-table-client"
import {
  BusinessEmailSenderStatusBanner,
  BusinessEmailSettingsPanel,
} from "@/components/organisms/ReviewsEmailSettings/business-email-settings-panel"
import { useBusinessProfileById } from "@/hooks/use-business-profiles"
import {
  useReviews,
  useSendReviewReply,
  useUpdateReviewResponse,
  type ReviewReplyFilter,
  type ReviewSortBy,
} from "@/hooks/use-reviews"
import { useDebounce } from "@/hooks/use-debounce"
import { useFeatureActionGuard } from "@/hooks/use-permissions"
import { useAuthStore } from "@/store/auth-store"
import { useBusinessProfileSettings } from "@/hooks/use-review-responder-settings"
import { reviewsPageCampaignsAndCustomersEnabled } from "@/config/reviews-page-features"

interface ReviewsTemplateProps {
  businessId: string
  businessName: string
}

export function ReviewsTemplate({ businessId, businessName }: ReviewsTemplateProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = React.useState<"reviews" | "campaign" | "customers" | "email">("reviews")
  const hasMountedRef = React.useRef(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [sortBy, setSortBy] = React.useState<ReviewSortBy>("recent")
  const [replyStatus, setReplyStatus] = React.useState<ReviewReplyFilter>("all")
  const [sortOpen, setSortOpen] = React.useState(false)
  const [selectedLocation, setSelectedLocation] = React.useState<string>("")
  const [settingsOpen, setSettingsOpen] = React.useState(false)

  const debouncedSearch = useDebounce(searchQuery, 500)

  const { user } = useAuthStore()
  const userUniqueId = user?.uniqueId || user?.UniqueId || user?.id || null

  const { profileData, profileDataLoading } = useBusinessProfileById(businessId || null)

  // Fetch business profile settings for review responder
  useBusinessProfileSettings(businessId, userUniqueId)

  // Initialize tab from URL query parameter
  React.useEffect(() => {
    const tabParam = searchParams.get("tab")
    if (tabParam === "reviews" || tabParam === "campaign" || tabParam === "customers" || tabParam === "email") {
      setActiveTab(tabParam)
    }
  }, [searchParams])

  // Update URL when tab changes
  const handleTabChange = React.useCallback((value: string) => {
    const newTab = value as "reviews" | "campaign" | "customers" | "email"
    setActiveTab(newTab)
    const params = new URLSearchParams(searchParams)
    params.set("tab", newTab)
    router.push(`?${params.toString()}`, { scroll: false })
  }, [router, searchParams])

  // Reviews only exist for linked GBP locations, keyed by their Google resource name.
  const locations = React.useMemo(() => {
    return gbpLocations(profileData?.Locations).map((location, index) => ({
      value: `${location.Name}__${index}`,
      name: location.Name,
      label: `${formatLocationLabel(location)} - ${index + 1}`,
      locationId: location.Name,
    }))
  }, [profileData])

  const handleLocationChange = React.useCallback((value: string) => {
    setSelectedLocation(value)
    const match = locations.find((loc) => loc.value === value)
    const params = new URLSearchParams(searchParams)
    if (match?.locationId) {
      params.set("locationId", match.locationId)
    } else {
      params.delete("locationId")
    }
    router.push(`?${params.toString()}`, { scroll: false })
  }, [locations, router, searchParams])

  React.useEffect(() => {
    if (locations.length === 0) {
      if (selectedLocation) setSelectedLocation("")
      return
    }

    const locationIdParam = searchParams.get("locationId")
    if (locationIdParam) {
      const match = locations.find((loc) => loc.locationId === locationIdParam)
      if (match && selectedLocation !== match.value) {
        setSelectedLocation(match.value)
        return
      }
    }

    const exists = locations.some((loc) => loc.value === selectedLocation)
    if (!exists) {
      setSelectedLocation(locations[0].value)
    }
  }, [locations, searchParams, selectedLocation])

  const selectedLocationId = React.useMemo(() => {
    if (!selectedLocation) return null
    const match = locations.find((loc) => loc.value === selectedLocation)
    return match?.name || null
  }, [locations, selectedLocation])

  // Get locationId in format locations/{id} for API
  const selectedLocationIdForApi = React.useMemo(() => {
    if (!selectedLocation) return null
    const match = locations.find((loc) => loc.value === selectedLocation)
    return match?.locationId || null
  }, [locations, selectedLocation])

  React.useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }

    if (activeTab === "reviews" && selectedLocationId) {
      queryClient.refetchQueries({ queryKey: ["reviews", selectedLocationId] })
      return
    }

    if (activeTab === "campaign" && selectedLocationIdForApi) {
      queryClient.refetchQueries({
        queryKey: ["review-campaigns", businessId, selectedLocationIdForApi],
      })
      return
    }

    if (activeTab === "customers" && selectedLocationIdForApi) {
      queryClient.refetchQueries({
        queryKey: ["review-customers", businessId, selectedLocationIdForApi],
      })
    }
  }, [activeTab, businessId, queryClient, selectedLocationId, selectedLocationIdForApi])

  const {
    reviews,
    totalReviews,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useReviews({
    locationId: selectedLocationId,
    sortBy,
    replyStatus,
    search: debouncedSearch,
  })

  const sendReviewReplyMutation = useSendReviewReply()
  const { mutateAsync: saveReviewResponse } = useUpdateReviewResponse()
  const guardUpdateReply = useFeatureActionGuard("reviews.replies.update")
  const guardSendReply = useFeatureActionGuard("reviews.replies.send")
  const handleAutoSaveReviewResponse = React.useCallback(
    async (payload: { businessId: string; reviewId: string; updatedResponse: string }) => {
      if (!guardUpdateReply()) return
      return saveReviewResponse(payload)
    },
    [guardUpdateReply, saveReviewResponse]
  )
  const handleSendReviewReply = React.useCallback(
    async (payload: { businessId: string; reviewId: string; replyText: string }) => {
      if (!guardSendReply()) return
      return sendReviewReplyMutation.mutateAsync(payload)
    },
    [guardSendReply, sendReviewReplyMutation]
  )

  const breadcrumbs = React.useMemo(
    () => [
      { label: "Home", href: "/" },
      { label: businessName },
      { label: "Reviews", href: `/business/${businessId}/reviews` },
    ],
    [businessName, businessId]
  )

  const reviewsExtrasEnabled = reviewsPageCampaignsAndCustomersEnabled

  return (
    <div className="flex flex-col h-screen">
      <PageHeader breadcrumbs={breadcrumbs} />
      <EntitlementsGuard entitlement="reviews" businessId={businessId}>
        <div className="w-full max-w-[1224px] flex-1 min-h-0 p-5 flex flex-col">
          <Tabs
            value={activeTab}
            onValueChange={handleTabChange}
            className="flex flex-col flex-1 min-h-0"
          >
            <div className="shrink-0 flex items-center justify-between gap-4">
              <TabsList>
                <TabsTrigger value="reviews">
                  <Star />
                  Reviews
                </TabsTrigger>
                <TabsTrigger value="campaign">
                  <MessageSquareText />
                  Campaigns
                </TabsTrigger>
                <TabsTrigger value="customers">
                  <Users />
                  Customers
                </TabsTrigger>
                <TabsTrigger value="email">
                  <Mail />
                  Email
                </TabsTrigger>
              </TabsList>

              {activeTab === "reviews" ? (
                <div className="flex items-center gap-3">
                  <Select value={selectedLocation} onValueChange={handleLocationChange}>
                    <SelectTrigger className="bg-transparent shadow-xs min-w-40 text-general-foreground gap-1">
                      <MapPin className="h-4 w-4 text-general-foreground" />
                      <SelectValue placeholder="Select location" />
                    </SelectTrigger>
                    <SelectContent align="end">
                      {locations.map((loc) => (
                        <SelectItem key={loc.value} value={loc.value}>
                          {loc.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button
                    variant="outline"
                    size="icon"
                    className="bg-white shadow-xs"
                    type="button"
                    aria-label="Reviews settings"
                    onClick={() => setSettingsOpen(true)}
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                </div>
              ) : activeTab === "campaign" || activeTab === "customers" ? (
                <div className="flex items-center gap-3">
                  <Select value={selectedLocation} onValueChange={handleLocationChange}>
                    <SelectTrigger className="bg-transparent shadow-xs min-w-40 text-general-foreground gap-1">
                      <MapPin className="h-4 w-4 text-general-foreground" />
                      <SelectValue placeholder="Select location" />
                    </SelectTrigger>
                    <SelectContent align="end">
                      {locations.map((loc) => (
                        <SelectItem key={loc.value} value={loc.value}>
                          {loc.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
            </div>

            <TabsContent value="reviews" className={cn("flex-1 min-h-0 overflow-hidden", "mt-4")}>
              <div className="bg-white rounded-lg p-4 flex flex-col gap-3 h-full min-h-0">
                <div className="flex items-center gap-3">
                  <InputGroup className="w-full max-w-[320px] bg-white">
                    <InputGroupAddon>
                      <Search className="h-4 w-4 text-general-muted-foreground" />
                    </InputGroupAddon>
                    <InputGroupInput
                      type="search"
                      placeholder="Search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </InputGroup>

                  <Select value={replyStatus} onValueChange={(value) => setReplyStatus(value as ReviewReplyFilter)}>
                    <SelectTrigger className="w-[170px] bg-white shadow-xs">
                      <SelectValue placeholder="Reply status" />
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="all">All reviews</SelectItem>
                      <SelectItem value="needs_reply">Needs reply</SelectItem>
                    </SelectContent>
                  </Select>

                  <Popover open={sortOpen} onOpenChange={setSortOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon"
                        className="bg-white shadow-xs"
                        type="button"
                        aria-label="Sort reviews"
                      >
                        <ArrowDownUp className="h-4 w-4" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-56 p-3" align="end">
                      <div className="px-1.5 pb-2">
                        <p className="text-sm font-medium">Sort by</p>
                      </div>
                      <div className="flex flex-col gap-1">
                        <Button
                          variant="ghost"
                          className="justify-start gap-2"
                          onClick={() => {
                            setSortBy("recent")
                            setSortOpen(false)
                          }}
                          type="button"
                        >
                          <span className="inline-flex w-4 justify-center">
                            {sortBy === "recent" ? <Check className="h-4 w-4" /> : null}
                          </span>
                          Most recent
                        </Button>
                        <Button
                          variant="ghost"
                          className="justify-start gap-2"
                          onClick={() => {
                            setSortBy("highest")
                            setSortOpen(false)
                          }}
                          type="button"
                        >
                          <span className="inline-flex w-4 justify-center">
                            {sortBy === "highest" ? <Check className="h-4 w-4" /> : null}
                          </span>
                          Highest rated
                        </Button>
                        <Button
                          variant="ghost"
                          className="justify-start gap-2"
                          onClick={() => {
                            setSortBy("lowest")
                            setSortOpen(false)
                          }}
                          type="button"
                        >
                          <span className="inline-flex w-4 justify-center">
                            {sortBy === "lowest" ? <Check className="h-4 w-4" /> : null}
                          </span>
                          Lowest rated
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="flex-1 min-h-0 overflow-hidden">
                  {!selectedLocationId ? (
                    <div className="flex items-center justify-center h-full">
                      <EmptyState
                        title="No location selected"
                        description="Please select a location to view reviews"
                        showCard={false}
                      />
                    </div>
                  ) : isLoading ? (
                    <div className="flex flex-col gap-3 overflow-y-auto h-full">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <ReviewsCardSkeleton key={idx} />
                      ))}
                    </div>
                  ) : reviews.length === 0 ? (
                    <div className="flex items-center justify-center h-full">
                      <EmptyState
                        title="No reviews found"
                        description={
                          searchQuery
                            ? "Try adjusting your search query"
                            : "No reviews available for this location"
                        }
                        showCard={false}
                      />
                    </div>
                  ) : (
                    <div
                      id="scrollableReviewsDiv"
                      className="overflow-y-auto h-full"
                      style={{ height: "100%" }}
                    >
                      <InfiniteScroll
                        dataLength={reviews.length}
                        next={fetchNextPage}
                        hasMore={hasNextPage ?? false}
                        loader={
                          <div className="py-4 flex justify-center">
                            <ReviewsCardSkeleton />
                          </div>
                        }
                        scrollableTarget="scrollableReviewsDiv"
                        className="flex flex-col gap-3"
                      >
                        {reviews.map((review, idx) => (
                          <ReviewsCard
                            key={review.ReviewId || idx}
                            reviewId={review.ReviewId}
                            businessId={businessId}
                            title={review.ReviewerDisplayName || "Anonymous"}
                            rating={review.numericRating || parseInt(review.StarRating) || 0}
                            reviewText={review.Comment || ""}
                            reviewerImageSrc={review.ReviewerProfilePhotoUrl || undefined}
                            createdAt={review.CreateTime || undefined}
                            generatedResponse={review.SuggestedResponse}
                            editedResponse={review.EditedResponse}
                            existingReply={review.ReviewReplyComment}
                            replySource={review.ReplySource}
                            isSending={sendReviewReplyMutation.isPending && sendReviewReplyMutation.variables?.reviewId === review.ReviewId}
                            onSend={(replyText) =>
                              handleSendReviewReply({
                                businessId,
                                reviewId: review.ReviewId,
                                replyText,
                              })
                            }
                            onAutoSave={handleAutoSaveReviewResponse}
                          />
                        ))}
                      </InfiniteScroll>
                    </div>
                  )}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="campaign" className={cn("flex-1 min-h-0 overflow-hidden", "mt-4")}>
              <div className="bg-white rounded-lg p-4 h-full min-h-0">
                {!selectedLocationIdForApi ? (
                  <div className="flex items-center justify-center h-full">
                    <EmptyState
                      title="No location selected"
                      description="Please select a location to view reviews"
                      showCard={false}
                    />
                  </div>
                ) : (
                  <>
                    <BusinessEmailSenderStatusBanner
                      businessId={businessId}
                      onEdit={() => handleTabChange("email")}
                    />
                    <CampaignsTableClient
                      businessId={businessId}
                      currentTab={activeTab}
                      selectedLocationIdForApi={selectedLocationIdForApi}
                    />
                  </>
                )}
              </div>
            </TabsContent>

            <TabsContent value="customers" className={cn("flex-1 min-h-0 overflow-hidden", "mt-4")}>
              <div className="bg-white rounded-lg p-4 h-full min-h-0">
                {!selectedLocationIdForApi ? (
                  <div className="flex items-center justify-center h-full">
                    <EmptyState
                      title="No location selected"
                      description="Please select a location to view reviews"
                      showCard={false}
                    />
                  </div>
                ) : (
                  <CustomersTableClient
                    businessId={businessId}
                    selectedLocationIdForApi={selectedLocationIdForApi}
                  />
                )}
              </div>
            </TabsContent>
            <TabsContent value="email" className={cn("flex-1 min-h-0 overflow-hidden", "mt-4")}>
              <BusinessEmailSettingsPanel
                businessId={businessId}
                businessName={businessName}
                businessWebsite={profileData?.Website || null}
              />
            </TabsContent>
          </Tabs>
        </div>
      </EntitlementsGuard>

      <ResponderSettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        businessId={businessId}
        userUniqueId={userUniqueId}
        locationId={selectedLocationIdForApi}
      />
    </div>
  )
}
