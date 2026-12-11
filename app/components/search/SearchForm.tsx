"use client";

import { useRef, useState } from "react";

import { CategoryCombobox, type Category } from "../minside/CategoryCombobox";

export default function SearchForm({
  categories,
  initialQuery,
  initialCategory,
}: {
  categories: Category[];
  initialQuery: string;
  initialCategory: string;
}) {
  const [category, setCategory] = useState(initialCategory);
  const fileInputRef = useRef<HTMLInputElement>(null);
const [isSearchingImage, setIsSearchingImage] = useState(false);

const handleImageSearch = async (file: File) => {
  const formData = new FormData();
  formData.append("file", file);

  try {
    setIsSearchingImage(true);

    const response = await fetch("/api/image-search", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Image search failed");
    }

    console.log("Image search results:", data.results);

  
  } catch (error) {
    console.error("Image search error:", error);
  } finally {
    setIsSearchingImage(false);
  }
};


  const selectedCategory = categories.find(
    (c) => c.name === category,
  );

  return (
    <form action="/find-ejendele" role="search" className="mt-4 flex gap-2 max-[450px]:grid">
      <label htmlFor="search-q" className="sr-only">
        Søgeord
      </label>

      <input
        id="search-q"
        name="q"
        type="search"
        autoFocus
        defaultValue={initialQuery}
        placeholder="F.eks. taske, cykel eller nøgler"
        className="mt-2 h-11 flex-1 rounded-sm border border-line bg-white px-5 text-[15px] text-navy placeholder:text-muted focus:border-orange focus:outline-none focus:ring-1 focus:ring-orange"
      />

      <label htmlFor="ny-kategori" className="sr-only">
        Kategori
      </label>

      <CategoryCombobox
        categories={categories}
        value={category}
        onChange={setCategory}
        disabled={false}
        allowCreate={false}
      />

      {/* Sender kategoriens ID, ikke dens navn */}
      <input
        type="hidden"
        name="category"
        value={selectedCategory?.id ?? ""}
      />

      <button
        type="submit"
        className="mt-2 h-11 rounded-sm bg-orange px-7 text-[16px] font-medium text-white transition-colors hover:bg-orange-dark"
      >
        Søg
      </button>
    </form>
  );
}