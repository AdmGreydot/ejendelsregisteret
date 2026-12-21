
import { NextResponse } from "next/server";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Der mangler en billedfil" },
        { status: 400 },
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Ugyldig filstørrelse" },
        { status: 400 },
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Billedformatet understøttes ikke" },
        { status: 400 },
      );
    }

    const apiUrl = process.env.IMAGE_SEARCH_API_URL;
    const apiSecret = process.env.EMBEDDING_API_SECRET;

    if (!apiUrl || !apiSecret) {
      console.error("API'en til billedbehandling er ikke konfigureret");

      return NextResponse.json(
        { error: "Billedbehandling er ikke tilgængelig" },
        { status: 500 },
      );
    }

    const pythonFormData = new FormData();
    pythonFormData.append("file", file);
    const start = performance.now();

    const pythonResponse = await fetch(
      `${apiUrl.replace(/\/$/, "")}/embedding`,
      {
        method: "POST",
        headers: {
          "x-internal-api-key": apiSecret,
        },
        body: pythonFormData,
        cache: "no-store",
        signal: AbortSignal.timeout(60_000),
      },
    );
    
    
    console.log(
      `PYTHON API FETCH TIME: ${(
        (performance.now() - start) /
        1000
      ).toFixed(3)}s`
    );
    if (!pythonResponse.ok) {
      const errorText = await pythonResponse.text();

      console.error("Fejl fra Python API til billedbehandling:", {
        status: pythonResponse.status,
        response: errorText,
      });

      return NextResponse.json(
        { error: "Billedet kunne ikke behandles" },
        { status: 502 },
      );
    }

    const result = await pythonResponse.json();

    if (
      !Array.isArray(result.embedding) ||
      result.embedding.length !== 768 ||
      !result.embedding.every(
        (value: unknown) =>
          typeof value === "number" && Number.isFinite(value),
      )
    ) {
      console.error("Python API returnerede en ugyldig vektor");

      return NextResponse.json(
        { error: "Ugyldigt svar fra billedbehandlingstjenesten" },
        { status: 502 },
      );
    }

    return NextResponse.json({
      embedding: result.embedding,
      dimensions: result.dimensions,
      model: result.model,
    });
  } catch (error) {
    console.error("Fejl under behandling af billedet:", error);

    return NextResponse.json(
      { error: "Kunne ikke generere billedets vektor" },
      { status: 500 },
    );
  }
}
