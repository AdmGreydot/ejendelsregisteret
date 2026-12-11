
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

type ImageMatch = {
  image_id: string;
  item_id: string;
  file_path: string;
  similarity: number;
};

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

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

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Image must be smaller than 10 MB" },
        { status: 400 },
      );
    }

    const pythonUrl = process.env.IMAGE_SEARCH_API_URL;

    if (!pythonUrl) {
      return NextResponse.json(
        { error: "Image search service URL is not configured" },
        { status: 500 },
      );
    }

    // Generate image embedding
    const pythonFormData = new FormData();
    pythonFormData.append("file", file, file.name);
    const embeddingSecret = process.env.EMBEDDING_API_SECRET;

    if (!embeddingSecret) {
      return NextResponse.json(
        { error: "Embedding API secret is not configured" },
        { status: 500 },
      );
    }
    const embeddingResponse = await fetch(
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

    if (!embeddingResponse.ok) {
      return NextResponse.json(
        { error: "Could not generate image embedding" },
        { status: 502 },
      );
    }

    const embeddingResult = await embeddingResponse.json();
    const embedding = embeddingResult.embedding;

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

    // Search similar images
    const { data: matches, error: searchError } = await admin.rpc(
      "match_item_images",
      {
        query_embedding: `[${embedding.join(",")}]`,
        match_count: 20,
      },
    );

    if (searchError) {
      console.error("Image search error:", searchError);

      return NextResponse.json(
        { error: "Could not search for similar images" },
        { status: 500 },
      );
    }

    if (!matches || matches.length === 0) {
      return NextResponse.json({
        success: true,
        count: 0,
        results: [],
        imageUrls: {},
      });
    }

    const SIMILARITY_THRESHOLD = 0.40;

    const imageMatches: ImageMatch[] = (matches ?? []).filter(
      (match: ImageMatch) => match.similarity >= SIMILARITY_THRESHOLD,
    );

    const uniqueItems = Array.from(
      imageMatches.reduce(
        (map: Map<string, ImageMatch>, match: ImageMatch) => {
          const existing = map.get(match.item_id);

          if (!existing || match.similarity > existing.similarity) {
            map.set(match.item_id, match);
          }

          return map;
        },
        new Map<string, ImageMatch>(),
      ).values(),
    );

    const itemIds = uniqueItems.map((match) => match.item_id);

    // Fetch item information
    const { data: items, error: itemsError } = await admin
      .from("items")
      .select(
        "id, name, description, status, brand, category_id, status_changed_at",
      )
      .in("id", itemIds);

    if (itemsError) {
      console.error("Image search items error:", itemsError);

      return NextResponse.json(
        { error: "Could not load matching items" },
        { status: 500 },
      );
    }

    // Fetch category names
    const categoryIds = [
      ...new Set(
        (items ?? [])
          .map((item) => item.category_id)
          .filter((id): id is number => id !== null),
      ),
    ];

    let categories: { id: number; name: string }[] = [];

    if (categoryIds.length > 0) {
      const { data, error: categoriesError } = await admin
        .from("categories")
        .select("id, name")
        .in("id", categoryIds);

      if (categoriesError) {
        console.error("Image search categories error:", categoriesError);

        return NextResponse.json(
          { error: "Could not load item categories" },
          { status: 500 },
        );
      }

      categories = data ?? [];
    }

    const categoryMap = new Map(
      categories.map((category) => [category.id, category.name]),
    );

    // Prepare image URLs for Results component
    const imageUrls: Record<string, string[]> = {};

    await Promise.all(
      (items ?? []).map(async (item) => {
        const itemImages = imageMatches.filter(
          (match: ImageMatch) => match.item_id === item.id,
        );

        const urls = itemImages.map((image: ImageMatch) => {
          const { data } = admin.storage
            .from("item-images")
            .getPublicUrl(image.file_path);
        
          return data.publicUrl;
        });

        imageUrls[item.id] = urls.filter(
          (url): url is string => url !== null,
        );
      }),
    );

    // Format results using the existing Match structure
    const results = uniqueItems
      .map((match) => {
        const item = items?.find(
          (item) => item.id === match.item_id,
        );

        if (!item) return null;

        return {
          item_id: item.id,
          name: item.name,
          description: item.description,
          status: item.status,
          brand: item.brand,
          category: categoryMap.get(item.category_id) ?? null,
          status_changed_at: item.status_changed_at,
          image_paths: matches
            .filter((image: ImageMatch) => image.item_id === item.id)
            .map((image: ImageMatch) => image.file_path),
          similarity: match.similarity,
        };
      })
      .filter((item) => item !== null);

    return NextResponse.json({
      success: true,
      count: results.length,
      results,
      imageUrls,
    });
  } catch (error) {
    console.error("Image search processing error:", error);

    return NextResponse.json(
      { error: "Image search failed" },
      { status: 500 },
    );
  }
}
