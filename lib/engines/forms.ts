// ============================================================
// LocalLink — Form Engine (lib/engines/forms.ts)
// Dynamic form definitions, schema validation with Zod,
// and mobile-friendly field generation.
// ============================================================

import { z } from 'zod';

export type FormFieldType =
  | 'text'
  | 'longtext'
  | 'number'
  | 'dropdown'
  | 'multiselect'
  | 'date'
  | 'time'
  | 'file'
  | 'checkbox'
  | 'signature';

export interface FormFieldDefinition {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
  helperText?: string;
}

export interface FormDefinition {
  id: string;
  tenant_id: string;
  purpose: 'enquiry' | 'quote' | 'intake' | 'custom_order' | 'waiver' | 'collection_item';
  title: string;
  fields: FormFieldDefinition[];
  is_active: boolean;
}

/**
 * Dynamically builds a Zod schema from a list of FormFieldDefinitions
 */
export function buildFormSchema(fields: FormFieldDefinition[]) {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const field of fields) {
    let fieldValidator: z.ZodTypeAny;

    switch (field.type) {
      case 'number':
        fieldValidator = z.coerce.number();
        break;
      case 'checkbox':
      case 'signature':
        fieldValidator = z.boolean();
        if (field.required) {
          fieldValidator = fieldValidator.refine((v) => v === true, {
            message: `${field.label} must be confirmed`,
          });
        }
        break;
      case 'multiselect':
        fieldValidator = z.array(z.string());
        if (field.required) {
          fieldValidator = (fieldValidator as z.ZodArray<any>).min(1, `${field.label} requires at least one selection`);
        }
        break;
      case 'file':
        fieldValidator = z.string().optional(); // File upload returns URL/Key string
        break;
      default:
        fieldValidator = z.string();
        if (field.required) {
          fieldValidator = (fieldValidator as z.ZodString).min(1, `${field.label} is required`);
        } else {
          fieldValidator = fieldValidator.optional();
        }
        break;
    }

    shape[field.id] = fieldValidator;
  }

  return z.object(shape);
}
