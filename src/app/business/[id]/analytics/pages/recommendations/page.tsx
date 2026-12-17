import { EntitlementsGuard } from "@/components/molecules/EntitlementsGuard"
import { PageRecommendationsTemplate } from "@/components/templates/PageRecommendationsTemplate"
import { getPageMetadata } from "@/config/seo"

export const metadata = {
  ...getPageMetadata("businessAnalytics"),
}

export default async function PageRecommendationsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <EntitlementsGuard entitlement="analytics" businessId={id}>
      <PageRecommendationsTemplate businessId={id} />
    </EntitlementsGuard>
  )
}
