export type WebsiteElementType = "form" | "map" | "embed";

export type WebsiteElement = {
  name: string;
  type: WebsiteElementType;
  description: string | null;
  config: Record<string, unknown> | null;
};
