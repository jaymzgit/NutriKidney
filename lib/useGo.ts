import { useCallback } from "react";
import { usePathname, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { pathOf } from "./appSections";

const TAB_PATHS = ["/", "/history", "/scan", "/chat", "/profile"];

/**
 * Open a main feature from anywhere, for the sidebar, search and shortcuts.
 * navigate() from a page above the tabs would add a second copy of every tab,
 * so go back to the tabs instead, and swap one feature page for the next.
 */
export function useGo() {
  const router = useRouter();
  const inTabs = TAB_PATHS.includes(usePathname());
  return useCallback(
    (href: string) => {
      const toTab = TAB_PATHS.includes(pathOf(href.split("?")[0]));
      if (inTabs) router.navigate(href as Href);
      else if (toTab) router.dismissTo(href as Href);
      else router.replace(href as Href);
    },
    [inTabs, router]
  );
}
