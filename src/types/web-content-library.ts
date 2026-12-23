export type WebFormFieldType =
  | "short_text" | "long_text" | "email" | "phone" | "number"
  | "dropdown" | "multiple_choice" | "checkboxes" | "date";

export type WebFormOption = { id: string; label: string };
export type WebFormField = {
  id: string;
  label: string;
  type: WebFormFieldType;
  required: boolean;
  options?: WebFormOption[];
  linked?: { fieldId: string; optionsByAnswer: Record<string, WebFormOption[]> };
};
export type WebFormDefinition = {
  fields: WebFormField[];
  buttonText: string;
  thankYouMessage: string;
};
export type WebForm = WebFormDefinition & { id: string; name: string; description: string };

export type WebMapLocation = { name?: string; address: string; googlePlaceId?: string | null };
export type WebPlaceSuggestion = WebMapLocation & { name: string; googlePlaceId: string };
export type WebMap = WebMapLocation & {
  id: string;
  name: string;
  description: string;
  visible: boolean;
  isDefault: boolean;
};
export type WebCta = {
  id: string;
  buttonText: string;
  description: string;
  type: "call" | "email" | "link";
  destination: string;
  url: string;
};

export type WebContentLibrary = {
  forms: WebForm[];
  maps: WebMap[];
  ctas: WebCta[];
  permissions: { canEdit: boolean; canManageMaps: boolean };
};
export type WebElementKind = "forms" | "maps" | "ctas";
export type WebElementDrafts = {
  forms: Omit<WebForm, "id" | "description">;
  maps: Omit<WebMap, "id">;
  ctas: Omit<WebCta, "id" | "url">;
};
