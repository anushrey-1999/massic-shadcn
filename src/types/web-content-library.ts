export type WebFormFieldType =
  | "short_text" | "long_text" | "email" | "phone" | "number"
  | "dropdown" | "multiple_choice" | "checkboxes" | "date" | "checkbox" | "buttons";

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

export type WebMapLocation = { name?: string; address: string; googlePlaceId?: string | null };
export type WebPlaceSuggestion = WebMapLocation & { name: string; googlePlaceId: string };
