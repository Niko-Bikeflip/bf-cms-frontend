import type { FieldType } from "../types";

/**
 * When a field edited in place is saved:
 *
 * - `commit`: the value is typed, so it is saved when the admin is done with it: on blur
 *   or Enter (a long text takes Enter as a new line and saves on Ctrl/Cmd+Enter).
 * - `change`: the value is picked, so picking it is the whole edit and saves at once.
 */
export type SaveTrigger = "commit" | "change";

/**
 * The save trigger of every field type; `null` for a type that has no one-line control and
 * is only edited in the edit form. Every type of the catalogue has to be listed, so a new
 * field type does not build until its behaviour is decided here.
 */
const SAVE_TRIGGER: Record<FieldType, SaveTrigger | null> = {
  text: "commit",
  long_text: "commit",
  slug: "commit",
  email: "commit",
  phone: "commit",
  url: "commit",
  number: "commit",
  money: "commit",
  // Typed into one input too: a date is entered part by part, a country as its code.
  date: "commit",
  datetime: "commit",
  country: "commit",

  boolean: "change",
  enum: "change",
  locale: "change",

  id: null,
  rich_text: null,
  boolean_group: null,
  code: null,
  json: null,
  key_value: null,
  password: null,
  file: null,
  image: null,
  images: null,
  relation_one: null,
  relation_many: null,
  admin: null,
};

/** A type the API sends that the catalogue does not know yet is not edited in place. */
export function saveTrigger(type: FieldType): SaveTrigger | null {
  return SAVE_TRIGGER[type] ?? null;
}
