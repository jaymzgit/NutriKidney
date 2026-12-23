import { createContext, useContext } from "react";

type TabBarCtx = {
  /** Height the floating bar covers at the bottom of a tab screen; 0 when it isn't showing. */
  space: number;
  /** Hide the bar for full-screen steps (camera, meal review). */
  setHidden: (hidden: boolean) => void;
};

/** Provided by app/(tabs)/_layout.tsx; screens outside the tabs get the default. */
export const TabBarContext = createContext<TabBarCtx>({ space: 0, setHidden: () => {} });

export const useTabBar = () => useContext(TabBarContext);
