import { useState } from "react";
import AiAssistantPanel from "./service/AiAssistantPanel";

function App() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
  

      {isOpen && (
        <div
          style={{
            position: "fixed",
            bottom: "92px",
            right: "24px",
            width: "min(420px, calc(100vw - 32px))",
            maxHeight: "75vh",
            overflowY: "auto",
            zIndex: 1000,
            boxShadow: "0 12px 32px rgba(0, 0, 0, 0.18)",
            borderRadius: "12px",
          }}
        >
          <AiAssistantPanel />
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Cerrar asistente de IA" : "Abrir asistente de IA"}
        title={isOpen ? "Cerrar asistente de IA" : "Abrir asistente de IA"}
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          width: "58px",
          height: "58px",
          borderRadius: "9999px",
          border: "none",
          backgroundColor: "#2563eb",
          color: "#ffffff",
          fontSize: "14px",
          fontWeight: 700,
          cursor: "pointer",
          zIndex: 1001,
          boxShadow: "0 8px 20px rgba(37, 99, 235, 0.35)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {isOpen ? "✕" : "IA"}
      </button>
    </>
  );
}

export default App;