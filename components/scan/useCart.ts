import { useCallback, useState } from "react";
import { useToast } from "@/components/Toast";
import { parseNumber } from "@/lib/parseInput";
import { PORTION_RULE, withPortion, withQuantity, type CartItem, type FoodResult } from "./cart";
import { toCartItem } from "./foods";

export function useCart() {
  const toast = useToast();
  const [cart, setCart] = useState<CartItem[]>([]);

  const edit = useCallback(
    (id: string, change: (item: CartItem) => CartItem) =>
      setCart((prev) => prev.map((i) => (i.id === id ? change(i) : i))),
    []
  );

  const addFood = useCallback(
    (food: FoodResult) => {
      const item = toCartItem(food, { added: true });
      setCart((prev) => [...prev, item]);
      toast(`Added ${food.name}`, "info", {
        action: { label: "Undo", onPress: () => setCart((prev) => prev.filter((i) => i.id !== item.id)) },
      });
    },
    [toast]
  );

  const remove = useCallback(
    (item: CartItem) => {
      const index = cart.findIndex((i) => i.id === item.id);
      setCart((prev) => prev.filter((i) => i.id !== item.id));
      toast(`Removed ${item.name}`, "info", {
        action: {
          label: "Undo",
          onPress: () => setCart((prev) => [...prev.slice(0, index), item, ...prev.slice(index)]),
        },
      });
    },
    [cart, toast]
  );

  return {
    cart,
    setCart,
    addFood,
    remove,
    setQuantity: (id: string, n: number) => edit(id, (i) => withQuantity(i, n)),
    setPortion: (id: string, grams: number) => edit(id, (i) => withPortion(i, grams)),
    /** Every keystroke in the portion box. Totals follow as soon as it is a valid portion. */
    typePortion: (id: string, text: string) =>
      edit(id, (i) => {
        const p = parseNumber(text, PORTION_RULE);
        return { ...(p.ok && p.value != null ? withPortion(i, p.value) : i), portionText: text };
      }),
    /** Leaving the box: a valid portion goes back to its clean form, a wrong one stays to be fixed. */
    endPortion: (id: string) =>
      edit(id, (i) =>
        i.portionText == null || parseNumber(i.portionText, PORTION_RULE).ok ? { ...i, portionText: undefined } : i
      ),
  };
}

export type Cart = ReturnType<typeof useCart>;

export const portionError = (item: CartItem): string | null => {
  if (item.portionText == null) return null;
  const p = parseNumber(item.portionText, PORTION_RULE);
  return p.ok ? null : p.error;
};
