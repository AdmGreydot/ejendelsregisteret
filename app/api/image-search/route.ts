
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const EMBEDDING_DIMENSIONS = 768;
const SIMILARITY_THRESHOLD = 0.40;

type ImageMatch = {
  image_id: string;
  item_id: string;
  file_path: string;
  similarity: number;
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const embedding = body.embedding;

    // Kontrollér, om billedvektoren er gyldig
    if (
      !Array.isArray(embedding) ||
      embedding.length !== EMBEDDING_DIMENSIONS ||
      !embedding.every(
        (value: unknown) =>
          typeof value === "number" && Number.isFinite(value),
      )
    ) {
      return NextResponse.json(
        { error: "Ugyldig billedvektor" },
        { status: 400 },
      );
    }

    const admin = createAdminClient();

    // Find lignende billeder ved hjælp af den eksisterende vektor
    const { data: matches, error: searchError } = await admin.rpc(
      "match_item_images",
      {
        query_embedding: `[${embedding.join(",")}]`,
        match_count: 20,
      },
    );

    if (searchError) {
      console.error("Fejl ved søgning efter lignende billeder:", searchError);

      return NextResponse.json(
        { error: "Kunne ikke søge efter lignende billeder" },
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

    const imageMatches: ImageMatch[] = (
      matches as ImageMatch[]
    ).filter(
      (match) => match.similarity >= SIMILARITY_THRESHOLD,
    );

    const uniqueItems = Array.from(
      imageMatches.reduce(
        (map: Map<string, ImageMatch>, match) => {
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

    // Hent oplysninger om genstandene
    const { data: items, error: itemsError } = await admin
      .from("items")
      .select(
        "id, name, description, status, brand, category_id, status_changed_at",
      )
      .in("id", itemIds);

    if (itemsError) {
      console.error("Fejl ved hentning af genstande:", itemsError);

      return NextResponse.json(
        { error: "Kunne ikke hente de matchende genstande" },
        { status: 500 },
      );
    }

    // Hent kategorinavne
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
        console.error("Fejl ved hentning af kategorier:", categoriesError);

        return NextResponse.json(
          { error: "Kunne ikke hente genstandenes kategorier" },
          { status: 500 },
        );
      }

      categories = data ?? [];
    }

    const categoryMap = new Map(
      categories.map((category) => [category.id, category.name]),
    );

    // Klargør billedadresser
    const imageUrls: Record<string, string[]> = {};

    (items ?? []).forEach((item) => {
      const itemImages = imageMatches.filter(
        (match) => match.item_id === item.id,
      );

      imageUrls[item.id] = itemImages.map((image) => {
        const { data } = admin.storage
          .from("item-images")
          .getPublicUrl(image.file_path);

        return data.publicUrl;
      });
    });

    // Klargør søgeresultaterne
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
          image_paths: imageMatches
            .filter((image) => image.item_id === item.id)
            .map((image) => image.file_path),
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
    console.error("Fejl under billedsøgningen:", error);

    return NextResponse.json(
      { error: "Billedsøgningen mislykkedes" },
      { status: 500 },
    );
  }
}
