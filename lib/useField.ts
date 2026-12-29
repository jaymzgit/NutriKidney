import { useState } from "react";
import type { Parsed } from "./parseInput";

/**
 * One text field with inline validation. Nothing is flagged while the user is
 * still typing their first try: the message shows on blur, then updates live
 * until it is fixed. On blur a valid answer is rewritten in its clean form.
 *
 *   const weight = useField(parseWeightKg, user?.weight_kg);
 *   <TextField label="Weight" suffix="kg" {...weight.props} />
 *   if (!weight.check()) return;   // before saving: shows the message
 *   save({ weight_kg: weight.value });
 */
export function useField<T extends string | number | null>(
  parse: (text: string) => Parsed<T>,
  initial?: string | number | null
) {
  const [text, setText] = useState(initial == null ? "" : String(initial));
  const [touched, setTouched] = useState(false);
  const result = parse(text);

  return {
    text,
    setText,
    /** The clean value, or null while the text is not valid. */
    value: result.ok ? result.value : null,
    valid: result.ok,
    /** Show the message now if there is one. Returns whether the field is valid. */
    check: () => {
      setTouched(true);
      return result.ok;
    },
    props: {
      value: text,
      onChangeText: setText,
      onBlur: () => {
        if (!text.trim()) return;
        setTouched(true);
        if (result.ok && result.value != null) setText(String(result.value));
      },
      error: touched && !result.ok ? result.error : undefined,
    },
  };
}
