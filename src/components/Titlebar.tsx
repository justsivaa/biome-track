import React, { useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauriRuntime } from "../services/api";

export const Titlebar: React.FC = () => {
  const [maximized, setMaximized] = useState(false);
  const native = isTauriRuntime();

  useEffect(() => {
    if (!native) return;
    const win = getCurrentWindow();
    let unlisten: (() => void) | undefined;
    void win.isMaximized().then(setMaximized);
    void win
      .onResized(() => {
        void win.isMaximized().then(setMaximized);
      })
      .then((fn) => {
        unlisten = fn;
      });
    return () => {
      if (unlisten) unlisten();
    };
  }, [native]);

  if (!native) return null;

  const win = getCurrentWindow();

  return (
    <div className="titlebar-controls">
      <div className="titlebar-divider" />
      <button
        type="button"
        className="win-ctrl"
        onClick={() => void win.minimize()}
        title="Minimize"
      >
        <Minus size={13.5} />
      </button>
      <button
        type="button"
        className="win-ctrl"
        onClick={() => void win.toggleMaximize()}
        title={maximized ? "Restore" : "Maximize"}
      >
        {maximized ? <Copy size={11.5} /> : <Square size={11.5} />}
      </button>
      <button
        type="button"
        className="win-ctrl win-ctrl-close"
        onClick={() => void win.close()}
        title="Close"
      >
        <X size={14} />
      </button>
    </div>
  );
};
