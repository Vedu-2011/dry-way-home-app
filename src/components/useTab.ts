import { useLayoutEffect } from "react";

/** The server names the tab in English, sometimes a moment after the page opens. It does not know the language. */
export function useTab(title: string) {
  useLayoutEffect(() => {
    const name = title ? `${title} | Dry Way Home` : "Dry Way Home";
    const set = () => {
      if (document.title !== name) document.title = name;
    };
    set();
    const late = new MutationObserver(set);
    late.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => late.disconnect();
  }, [title]);
}

/** For while a map loads, or can't: the server's English name for the tab would be wrong in Spanish. */
export function PlainTab() {
  useTab("");
  return null;
}
