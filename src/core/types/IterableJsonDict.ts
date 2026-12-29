/**
 * JSON value accepted in Iterable `dataFields` bags (events, purchases, profile updates).
 *
 * Matches what the React Native bridge accepts: nested objects, arrays, primitives, and `null`.
 */
export type IterableJsonValue =
  | string
  | number
  | boolean
  | null
  | IterableJsonDict
  | IterableJsonArray;

/** JSON array whose elements are {@link IterableJsonValue}. */
export type IterableJsonArray = IterableJsonValue[];

/**
 * JSON object with string keys and {@link IterableJsonValue} values.
 */
export type IterableJsonDict = {
  [key: string]: IterableJsonValue;
};