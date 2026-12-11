import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const formData = await request.formData();

    const file = formData.get("file");
    const imageId = formData.get("imageId");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required" },
        { status: 400 },
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "File must be an image" },
        { status: 400 },
      );
    }

    if (typeof imageId !== "string" || !imageId.trim()) {
      return NextResponse.json(
        { error: "Image ID is required" },
        { status: 400 },
      );
    }

    const { data: image, error: imageError } = await supabase
      .from("item_images")
      .select("id, item_id")
      .eq("id", imageId)
      .single();

    if (imageError || !image) {
      return NextResponse.json(
        { error: "Image not found" },
        { status: 404 },
      );
    }

    const { data: item, error: itemError } = await supabase
      .from("items")
      .select("id")
      .eq("id", image.item_id)
      .eq("user_id", user.id)
      .single();

    if (itemError || !item) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 },
      );
    }

    const pythonUrl = process.env.IMAGE_SEARCH_API_URL;

    if (!pythonUrl) {
      return NextResponse.json(
        { error: "Image search service URL is not configured" },
        { status: 500 },
      );
    }

    const pythonFormData = new FormData();
    pythonFormData.append("file", file, file.name);
    const embeddingSecret = process.env.EMBEDDING_API_SECRET;

    if (!embeddingSecret) {
      return NextResponse.json(
        { error: "Embedding API secret is not configured" },
        { status: 500 },
      );
    }
    const response = await fetch(
      `${pythonUrl.replace(/\/$/, "")}/embedding`,
      {
        headers: {
          "x-internal-api-key": embeddingSecret,
        },
        method: "POST",
        body: pythonFormData,
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: "Could not generate image embedding" },
        { status: 502 },
      );
    }

    const result = await response.json();

    const embedding = result.embedding;

    if (
      !Array.isArray(embedding) ||
      embedding.length !== 768 ||
      !embedding.every(
        (value: unknown) =>
          typeof value === "number" && Number.isFinite(value),
      )
    ) {
      return NextResponse.json(
        { error: "Invalid embedding returned by image service" },
        { status: 502 },
      );
    }


    const admin = createAdminClient();

    const { error: updateError } = await admin
      .from("item_images")
      .update({
        embedding: `[${embedding.join(",")}]`,
      })
      .eq("id", imageId);

    if (updateError) {
      console.error("Embedding save error:", updateError);

      return NextResponse.json(
        { error: "Could not save image embedding" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      imageId,
      dimensions: embedding.length,
    });
  } catch (error) {
    console.error("Image embedding error:", error);

    return NextResponse.json(
      { error: "Image embedding processing failed" },
      { status: 500 },
    );
  }
}
