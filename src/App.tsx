import React, { useEffect } from "react";
import { AnalyticsView } from "./components/AnalyticsView";
import { BinView } from "./components/BinView";
import { ConfirmModal } from "./components/ConfirmModal";
import { InspectorPanel } from "./components/InspectorPanel";
import { NewItemModal } from "./components/NewItemModal";
import { SettingsModal } from "./components/SettingsModal";
import { Sidebar } from "./components/Sidebar";
import { TableView } from "./components/TableView";
import { FilterBar, Toolbar } from "./components/Toolbar";
import { useTrackerStore } from "./store/useTrackerStore";

export const App: React.FC = () => {
  const {
    init,
    viewMode,
    selectedItemId,
    selectItem,
    setShowNewModal,
    toastMessage,
  } = useTrackerStore();

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT";
      if (!inInput && e.key.toLowerCase() === "c") {
        e.preventDefault();
        setShowNewModal(true);
      }
      if (e.key === "Escape" && selectedItemId) {
        void selectItem(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedItemId, selectItem, setShowNewModal]);

  return (
    <div className="app-frame">
      <div className="app-shell">
        <Sidebar />
        <div className="main-column">
          <Toolbar />
          <div className="workspace-body">
            <main className="main-pane">
              <FilterBar />
              {viewMode === "table" && <TableView />}
              {viewMode === "analytics" && <AnalyticsView />}
              {viewMode === "bin" && <BinView />}
            </main>
            <InspectorPanel />
          </div>
        </div>

        <NewItemModal />
        <SettingsModal />
        <ConfirmModal />

        {toastMessage && <div className="toast">{toastMessage}</div>}
      </div>
    </div>
  );
};

export default App;
