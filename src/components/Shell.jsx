"use client";

import { usePathname } from "next/navigation";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { TOAST_CONFIG } from "@/config/appConfig";

export default function Shell({ children }) {
  const pathname = usePathname();
  const isTemplateEditor = /^\/templates\/(new|[^/]+\/edit)$/.test(pathname);

  return (
    <div className="app-shell" style={{ padding: isTemplateEditor ? "12px 24px" : 24 }}>
      <ToastContainer {...TOAST_CONFIG} />
      {!isTemplateEditor && (
        <header className="app-header">
          <h1 className="app-title">SmartBadge Designer-SVG</h1>
        </header>
      )}
      {children}
    </div>
  );
}
