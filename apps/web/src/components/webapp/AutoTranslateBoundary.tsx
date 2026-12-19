"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { AppLanguageCode } from "@/lib/global-locale";
import { translateUiText } from "@/lib/i18n-translator";

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "CODE",
  "PRE",
  "KBD",
  "SVG",
  "NOSCRIPT",
  "TEXTAREA",
]);

const TRANSLATABLE_ATTRS = ["placeholder", "title", "aria-label"] as const;

const originalTextMap = new WeakMap<Text, string>();
const lastAppliedTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Partial<Record<(typeof TRANSLATABLE_ATTRS)[number], string>>>();
const lastAppliedAttrMap = new WeakMap<Element, Partial<Record<(typeof TRANSLATABLE_ATTRS)[number], string>>>();

function isInsideSkipElement(node: Node | null): boolean {
  let cur: Node | null = node;
  while (cur) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const el = cur as Element;
      if (SKIP_TAGS.has(el.tagName)) return true;
      if (el.getAttribute("data-no-translate") === "true") return true;
    }
    cur = cur.parentNode;
  }
  return false;
}

function translateTextNode(node: Text, lang: AppLanguageCode, currency: string): void {
  const currentVal = node.nodeValue ?? "";
  if (!currentVal.trim()) return;
  if (isInsideSkipElement(node.parentNode)) return;

  const lastApplied = lastAppliedTextMap.get(node);
  if (!originalTextMap.has(node) || (lastApplied !== undefined && currentVal !== lastApplied)) {
    // React rendered fresh source text into this text node — record new original!
    originalTextMap.set(node, currentVal);
  }

  const source = originalTextMap.get(node) ?? currentVal;
  const translated = translateUiText(source, lang, currency);
  if (node.nodeValue !== translated) {
    node.nodeValue = translated;
  }
  lastAppliedTextMap.set(node, translated);
}

function translateElementAttrs(el: Element, lang: AppLanguageCode, currency: string): void {
  if (SKIP_TAGS.has(el.tagName) || el.getAttribute("data-no-translate") === "true") return;

  let origStore = originalAttrMap.get(el);
  let lastStore = lastAppliedAttrMap.get(el);
  if (!origStore) {
    origStore = {};
    originalAttrMap.set(el, origStore);
  }
  if (!lastStore) {
    lastStore = {};
    lastAppliedAttrMap.set(el, lastStore);
  }

  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val || !val.trim()) continue;
    if (origStore[attr] === undefined || (lastStore[attr] !== undefined && val !== lastStore[attr])) {
      origStore[attr] = val;
    }
    const source = origStore[attr] ?? val;
    const translated = translateUiText(source, lang, currency);
    if (val !== translated) {
      el.setAttribute(attr, translated);
    }
    lastStore[attr] = translated;
  }
}

function applySubtreeTranslation(root: Node, lang: AppLanguageCode, currency: string): void {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNode(root as Text, lang, currency);
    return;
  }

  if (root.nodeType === Node.ELEMENT_NODE) {
    translateElementAttrs(root as Element, lang, currency);
  }

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  let current: Node | null = walker.nextNode();
  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      translateTextNode(current as Text, lang, currency);
    } else if (current.nodeType === Node.ELEMENT_NODE) {
      translateElementAttrs(current as Element, lang, currency);
    }
    current = walker.nextNode();
  }
}

/**
 * Reactive zero-corruption DOM translation boundary:
 * - Preserves original source text in WeakMaps so switching id -> en -> ar -> ja -> id
 *   never corrupts or double-translates text nodes.
 * - Watches dynamic tab switches, modals, dropdowns, and React updates via MutationObserver.
 */
export function AutoTranslateBoundary({
  language,
  currency = "IDR",
  children,
}: {
  language: AppLanguageCode;
  currency?: string;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const langRef = useRef(language);
  const currencyRef = useRef(currency);
  langRef.current = language;
  currencyRef.current = currency;

  const isApplyingRef = useRef(false);

  const runPass = (target?: Node) => {
    const root = target ?? containerRef.current;
    if (!root || isApplyingRef.current) return;
    isApplyingRef.current = true;
    try {
      applySubtreeTranslation(root, langRef.current, currencyRef.current);
    } finally {
      isApplyingRef.current = false;
    }
  };

  useLayoutEffect(() => {
    runPass();
  }, [language, currency]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    let scheduled = false;
    const schedulePass = () => {
      if (scheduled || isApplyingRef.current) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        runPass();
      });
    };

    const observer = new MutationObserver((mutations) => {
      if (isApplyingRef.current) return;
      for (const m of mutations) {
        if (m.type === "childList" && m.addedNodes.length > 0) {
          schedulePass();
          return;
        }
        if (m.type === "characterData") {
          schedulePass();
          return;
        }
        if (m.type === "attributes" && m.attributeName) {
          schedulePass();
          return;
        }
      }
    });

    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "title", "aria-label"],
    });

    // Run once after mount in case initial children hydrated asynchronously
    runPass();

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="contents">
      {children}
    </div>
  );
}
