import type { Inset, Padding } from "./ListRow";

// The row bleeds outside its container by the amount it pads itself, so its hover highlight is wider than the text.
export const insets: Record<Inset, string> = { sm: "-mx-2 px-2", lg: "-mx-5 px-5" };
export const paddings: Record<Padding, string> = { sm: "py-2", md: "py-2.5", lg: "py-3" };
