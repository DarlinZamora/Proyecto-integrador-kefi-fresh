// src/service/aiService.js

const GEMINI_API_KEY =
  typeof import.meta !== "undefined" && import.meta.env?.VITE_GEMINI_API_KEY
    ? import.meta.env.VITE_GEMINI_API_KEY
    : "";

/**
 * 1. VALIDACIÓN DE ENTRADA (antes de enviar)
 */
export function validateInput(texto) {
  if (typeof texto !== "string") {
    throw new Error("El texto ingresado no tiene un formato válido.");
  }

  const limpio = texto.trim();

  if (limpio.length === 0) {
    throw new Error("Por favor, escribe algo antes de solicitar el análisis.");
  }

  if (limpio.length < 10) {
    throw new Error(
      "El texto es muy corto. Escribe al menos 10 caracteres para analizar."
    );
  }

  if (limpio.length > 1000) {
    throw new Error(
      "El texto supera el límite permitido de 1000 caracteres."
    );
  }

  return limpio;
}

/**
 * 2. VALIDACIÓN DE RESPUESTA (antes de mostrar en pantalla)
 */
function validateAiResponse(data) {
  if (!data || typeof data !== "object") {
    throw new Error(
      "La respuesta del servicio de IA no tiene un formato válido."
    );
  }

  if (typeof data.resumen !== "string" || data.resumen.trim() === "") {
    throw new Error(
      "La respuesta de IA llegó incompleta (falta el resumen)."
    );
  }

  if (!Array.isArray(data.recomendaciones) || data.recomendaciones.length === 0) {
    throw new Error(
      "La respuesta de IA no incluye recomendaciones estructuradas."
    );
  }

  return {
    resumen: data.resumen.trim(),
    prioridad:
      typeof data.prioridad === "string" && data.prioridad.trim() !== ""
        ? data.prioridad.trim()
        : "Media",
    recomendaciones: data.recomendaciones.map((item) => String(item)),
  };
}

/**
 * Obtiene automáticamente los modelos disponibles para esta API Key
 */
async function obtenerModelosDisponibles(cleanKey) {
  let res;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent( cleanKey )}` ); } catch { throw new Error( "No se pudo conectar con el servicio de IA. Verifica tu conexión a internet." ); }  if (!res.ok) { let detalle = ""; try { const errJson = await res.json(); detalle = errJson?.error?.message ? ` - ${errJson.error.message}` : "";
    } catch {
      // Sin cuerpo JSON adicional
    }
    throw new Error(
      `No se pudo listar modelos en Gemini (HTTP ${res.status})${detalle}.`
    );
  }

  const data = await res.json();
  const lista = Array.isArray(data?.models) ? data.models : [];

  const soportados = lista
    .filter(
      (m) =>
        typeof m?.name === "string" &&
        Array.isArray(m?.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes("generateContent")
    )
    .map((m) => m.name.replace(/^models\//, ""));

  if (soportados.length === 0) {
    throw new Error(
      "Tu clave API no devolvió modelos compatibles con generateContent. Revisa el proyecto en Google AI Studio."
    );
  }

  // Priorizamos modelos flash si existen en la lista
  soportados.sort((a, b) => {
    const aFlash = a.includes("flash") ? 0 : 1;
    const bFlash = b.includes("flash") ? 0 : 1;
    return aFlash - bFlash;
  });

  return soportados;
}

/**
 * 3. LLAMADA A LA API DE GEMINI
 */
async function callGeminiApi(textoValido) {
  const cleanKey = (GEMINI_API_KEY || "").trim();

  if (!cleanKey) {
    throw new Error(
      "No se encontró VITE_GEMINI_API_KEY en el entorno. Revisa tu archivo .env/.env.local o el secret en GitHub Actions."
    );
  }

  const modelosDisponibles = await obtenerModelosDisponibles(cleanKey);

  const promptEstructurado = `Eres el asistente de análisis de Kefi-Fresh (tienda de productos naturales a base de kéfir).
Analiza este texto: "${textoValido}"

Responde ÚNICAMENTE con un JSON válido (sin bloques \`\`\`json ni texto extra) usando exactamente esta estructura:
{
  "resumen": "resumen breve en español",
  "prioridad": "Baja | Media | Alta",
  "recomendaciones": ["recomendación 1", "recomendación 2", "recomendación 3"]
}`;

  let ultimoError = "No se pudo completar la consulta con los modelos disponibles.";

  for (const modelo of modelosDisponibles.slice(0, 4)) {
    let response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(
          cleanKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: promptEstructurado }],
              },
            ],
          }),
        }
      );
    } catch {
      throw new Error(
        "No se pudo conectar con el servicio de IA. Verifica tu conexión a internet."
      );
    }

    if (!response.ok) {
      let detalle = "";
      try {
        const errJson = await response.json();
        detalle = errJson?.error?.message ? ` - ${errJson.error.message}` : "";
      } catch {
        // Sin cuerpo JSON adicional
      }
      ultimoError = `Error con modelo "${modelo}" (HTTP ${response.status})${detalle}.`;
      continue;
    }

    const data = await response.json();
    const textoCrudo = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!textoCrudo) {
      ultimoError = `El modelo "${modelo}" no devolvió contenido legible.`;
      continue;
    }

    const limpioJson = textoCrudo
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    try {
      return validateAiResponse(JSON.parse(limpioJson));
    } catch {
      return validateAiResponse({
        resumen: limpioJson,
        prioridad: "Media",
        recomendaciones: [
          "Revisar el detalle de la consulta ingresada.",
          "Dar seguimiento desde el equipo de Kefi-Fresh.",
        ],
      });
    }
  }

  throw new Error(ultimoError);
}

/**
 * FUNCIÓN PRINCIPAL QUE CONSUMIRÁ TU COMPONENTE REACT
 */
export async function solicitarAnalisisIA(
  textoUsuario,
  { simularError = false } = {}
) {
  if (simularError) {
    throw new Error(
      "Simulación activa: error controlado del servicio de análisis de IA."
    );
  }

  const textoValido = validateInput(textoUsuario);
  return await callGeminiApi(textoValido);
}