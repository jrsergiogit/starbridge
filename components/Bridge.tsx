"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { trackStarBridgeEvent } from "@/lib/analytics/tracker";

const LiFiWidget = dynamic(
  () => import("@lifi/widget").then((module) => module.LiFiWidget),
  { ssr: false }
);

export default function Bridge() {
  const [isCompact, setIsCompact] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    trackStarBridgeEvent("bridge_opened", { feature: "lifi_widget_view" });
  }, []);

  useEffect(() => {
    const compactMedia = window.matchMedia("(max-width: 1199px)");
    const mobileMedia = window.matchMedia("(max-width: 767px)");

    const updateCompact = () => setIsCompact(compactMedia.matches);
    const updateMobile = () => setIsMobile(mobileMedia.matches);

    updateCompact();
    updateMobile();
    compactMedia.addEventListener("change", updateCompact);
    mobileMedia.addEventListener("change", updateMobile);

    return () => {
      compactMedia.removeEventListener("change", updateCompact);
      mobileMedia.removeEventListener("change", updateMobile);
    };
  }, []);

  const widget = useRef<HTMLElement>(null);
  const preferredTab = useRef(1);

  useEffect(() => {
    const root = widget.current;
    if (!root) return;
    // LI.FI 3.28 split tabs are Swap, Bridge in DOM order. Setting
    // subvariantOptions.split permanently removes the switcher.
    const selector = '[role="tablist"][aria-label="tabs"]';
    const params = new URLSearchParams(location.search);
    const preset = ["fromChain","toChain","fromToken","toToken","fromAmount","toAddress","swap","tab","mode"]
      .some(key => params.has(key)) || /swap|fromToken|toToken|fromAmount/i.test(location.hash);
    const tabs = () => root.querySelectorAll<HTMLButtonElement>(selector + ' button[role="tab"]');
    const remember = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest('button[role="tab"]');
      if (!button) return;
      const index = Array.from(tabs()).findIndex(item => item === button);
      if (index === 0 || index === 1) preferredTab.current = index;
    };
    root.addEventListener("click", remember, true);
    const observer = new MutationObserver(selectInitial);
    function selectInitial() {
      const buttons = tabs();
      if (buttons.length !== 2) return;
      observer.disconnect();
      const target = buttons[preferredTab.current];
      if (!preset && !root?.querySelector('input[value]:not([type="hidden"]):not([value=""])') &&
          target.getAttribute("aria-selected") === "false" && !target.disabled) {
        target.click();
      }
    }
    observer.observe(root, {childList:true, subtree:true});
    selectInitial();
    return () => {
      observer.disconnect();
      root.removeEventListener("click", remember, true);
    };
  }, [isCompact]);

  const config = useMemo(
    () => ({
      appearance: "dark" as const,

      variant: (isCompact ? "compact" : "wide") as "compact" | "wide",

      // Split mantém as abas Bridge + Swap
      subvariant: "split" as const,

      // Mobile: desativa rotas relayer/Permit2 como teste de compatibilidade
      // com carteiras móveis que não apresentam o pedido de assinatura.
      // Desktop permanece com o comportamento anterior.
      useRelayerRoutes: !isMobile,

      // Taxa de 1% cobrada pela integradora (StarBridge) em cada transação.
      // Requer que a carteira/integrator "BridgeSaver" esteja habilitada
      // para coleta de fees no painel da LI.FI (portal.li.fi), senão a
      // taxa não é efetivamente cobrada mesmo estando configurada aqui.
      fee: 0.01,

      exchanges: {
        deny: ["nordstern"],
      },

      theme: {
        palette: {
          primary: {
            main: "#8B5CF6",
          },
          background: {
            paper: "#121215",
            default: "#09090b",
          },
        },

        container: {
          border: "none",
          borderRadius: "22px",
          boxShadow: "none",
          width: "100%",
          maxWidth: "100%",
          maxHeight: 720,
        },

        typography: {
          fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
        },
      },
    }),
    [isCompact, isMobile]
  );

  return (
    <section ref={widget} className="lifi-widget-wrap bridge-default">
      <style>{`
        .bridge-default [role="tablist"][aria-label="tabs"] {
          gap: 4px;
          border-bottom: 1px solid rgba(255,255,255,.09);
        }
        .bridge-default [role="tablist"][aria-label="tabs"] ~ [class*="indicator"] { display: none; }
        .bridge-default [role="tablist"][aria-label="tabs"] button[role="tab"] {
          position: relative;
          min-width: 0;
          padding: 0 clamp(10px, 3vw, 18px);
          border: 0;
          border-radius: 8px 8px 0 0;
          background: transparent;
          color: #a7a7b6;
          font-weight: 600;
          transition: background-color .18s, color .18s;
        }
        .bridge-default [role="tablist"][aria-label="tabs"] button[role="tab"]:nth-of-type(2) { order: -1; }
        .bridge-default [role="tablist"][aria-label="tabs"] button[role="tab"]:hover { background-color: #ffffff09; color: white; }
        .bridge-default [role="tablist"][aria-label="tabs"] button[role="tab"][aria-selected="true"] {
          color: #fff;
          background: linear-gradient(0deg, #7963ff20, transparent);
        }
        .bridge-default [role="tablist"][aria-label="tabs"] button[role="tab"][aria-selected="true"]::after {
          content: "";
          position: absolute;
          inset: auto 6px 0;
          height: 2px;
          background: linear-gradient(95deg,#a34cff 0%,#6d63ff 48%,#438cff 100%);
          box-shadow: 0 0 9px #785bff88;
        }
        .bridge-default [role="tablist"][aria-label="tabs"] button[role="tab"]:focus-visible { outline: 2px solid #b3a5ff; outline-offset: -2px; }
      `}</style>
      <LiFiWidget
        key={isCompact ? "compact" : "wide"}
        integrator="BridgeSaver"
        config={config}
      />
    </section>
  );
}