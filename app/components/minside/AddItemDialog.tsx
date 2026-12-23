"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { userMessage } from "@/lib/errors";

import { CategoryCombobox, type Category } from "./CategoryCombobox";
import { AddItemTrigger } from "./AddItemTrigger";
import { FileDropzone } from "./FileDropzone";

export type { Category };

const MB = 1024 * 1024;
type ImageDraft = {
  id: string;
  file: File;
  embedding: number[] | null;
  status: "processing" | "ready" | "error";
  error?: string;
};

const fieldClass =
  "mt-2 w-full rounded-sm border border-line bg-white px-3.5 text-[15px] text-navy placeholder:text-muted focus:border-orange focus:outline-none focus:ring-1 focus:ring-orange disabled:opacity-60";
const labelClass = "block text-[14px] font-semibold text-navy";

export function AddItemDialog({
  userId,
  categories,
  itemCount,
  includedItems,
  extraItemPrice,
  canAddItems,
  free = false,
}: {
  userId: string;
  categories: Category[];
  itemCount: number;
  includedItems: number;
  extraItemPrice: number;
  /** Falsk når medlemskabet ikke er aktivt. Databasen spærrer også, men
   *  en deaktiveret knap forklarer hvorfor frem for at fejle ved gem. */
  canAddItems: boolean;
  /** Free account — see AccountTabs. */
  free?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  /**
   * Spærre mod dobbelt-indsendelse.
   *
   * `pending` er state, og state opdateres asynkront — to hurtige klik kan
   * begge nå ind i save() før knappen når at blive deaktiveret, og så
   * oprettes ejendelen to gange. En ref opdateres synkront og lukker hullet.
   */
  const savingRef = useRef(false);
  const router = useRouter();

  const [category, setCategory] = useState("");
  const [serials, setSerials] = useState<string[]>([""]);
  const [images, setImages] = useState<ImageDraft[]>([]);
  const [documents, setDocuments] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open() {
    setCategory("");
    setSerials([""]);
    setImages([]);
    setDocuments([]);
    setError(null);
    dialogRef.current?.showModal();
  }


  function close() {
    if (!pending) dialogRef.current?.close();
  }

  /** Filnavne skal være sikre at bruge som storage-nøgle. */
  function safeName(name: string) {
    return name.replace(/[^a-zA-Z0-9._-]/g, "_");
  }

  async function generateEmbedding(image: ImageDraft) {
    try {
      const formData = new FormData();
      formData.append("file", image.file);
  
      const response = await fetch("/api/generate-image-embedding", {
        method: "POST",
        body: formData,
      });
  
      const result = await response.json();
  
      if (!response.ok) {
        throw new Error(result.error || "Embedding generation failed");
      }
  
      setImages((current) =>
        current.map((img) =>
          img.id === image.id
            ? {
                ...img,
                embedding: result.embedding,
                status: "ready",
                error: undefined,
              }
            : img,
        ),
      );
    } catch (error) {
      setImages((current) =>
        current.map((img) =>
          img.id === image.id
            ? {
                ...img,
                status: "error",
                error:
                  error instanceof Error
                    ? error.message
                    : "Could not process image",
              }
            : img,
        ),
      );
    }
  }
  function handleImagesChange(files: File[]) {
    setImages((current) => {
      const next = files.map((file) => {
        const existing = current.find((img) => img.file === file);
  
        if (existing) return existing;
  
        const image: ImageDraft = {
          id: crypto.randomUUID(),
          file,
          embedding: null,
          status: "processing",
        };
  
        queueMicrotask(() => generateEmbedding(image));
  
        return image;
      });
  
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
  
    if (savingRef.current) return;
  
    if (images.some((image) => image.status === "processing")) {
      setError("Vent venligst, indtil alle billeder er behandlet.");
      return;
    }
  
    if (images.some((image) => image.status === "error" || !image.embedding)) {
      setError("Et eller flere billeder kunne ikke behandles. Prøv igen.");
      return;
    }
  
    savingRef.current = true;
    setPending(true);
    setError(null);
  
    const form = new FormData(event.currentTarget);
    const supabase = createClient();
  
    try {
      // Opretter kategorien, hvis den ikke findes
      let categoryId: number | null = null;
  
      if (category.trim() !== "") {
        const { data: id, error: categoryError } = await supabase.rpc(
          "get_or_create_category",
          { raw_name: category },
        );
  
        if (categoryError) {
          setError(
            userMessage(categoryError, "Kategorien kunne ikke oprettes."),
          );
          return;
        }
  
        categoryId = (id as number | null) ?? null;
      }
  
      // Opretter ejendelen
      const { data: item, error: itemError } = await supabase
        .from("items")
        .insert({
          user_id: userId,
          name: String(form.get("navn")).trim(),
          brand: String(form.get("maerke") ?? "").trim() || null,
          description: String(form.get("beskrivelse") ?? "").trim() || null,
          category_id: categoryId,
        })
        .select("id")
        .single();
  
      if (itemError || !item) {
        setError(
          userMessage(itemError, "Ejendelen kunne ikke oprettes. Prøv igen.", {
            "42501":
              "Du skal have et aktivt medlemskab for at oprette ejendele. Tegn eller genoptag dit medlemskab under Profil.",
          }),
        );
        return;
      }
  
      // Gemmer serienumre
      const cleanSerials = serials.map((s) => s.trim()).filter(Boolean);
  
      if (cleanSerials.length > 0) {
        const { error: serialError } = await supabase
          .from("item_serials")
          .insert(
            cleanSerials.map((serial) => ({
              item_id: item.id,
              serial,
            })),
          );
  
        if (serialError) throw serialError;
      }
  
      // Upload af billeder med allerede genererede embeddings
      for (const image of images) {
        const file = image.file;
        const path = `${userId}/${item.id}/${Date.now()}-${safeName(file.name)}`;
  
        const { error: uploadError } = await supabase.storage
          .from("item-images")
          .upload(path, file);
  
        if (uploadError) throw uploadError;
  
        const { error: insertError } = await supabase
          .from("item_images")
          .insert({
            item_id: item.id,
            file_path: path,
            file_name: file.name,
            embedding: image.embedding,
          });
  
        if (insertError) throw insertError;
      }
  
      // Upload af dokumenter
      for (const file of documents) {
        const path = `${userId}/${item.id}/${Date.now()}-${safeName(file.name)}`;
  
        const { error: uploadError } = await supabase.storage
          .from("item-documents")
          .upload(path, file);
  
        if (uploadError) throw uploadError;
  
        const { error: insertError } = await supabase
          .from("item_documents")
          .insert({
            item_id: item.id,
            file_path: path,
            file_name: file.name,
          });
  
        if (insertError) throw insertError;
      }
  
      dialogRef.current?.close();
      router.refresh();
    } catch (caught) {
      setError(
        userMessage(
          caught,
          "Ejendelen blev oprettet, men filerne kunne ikke lægges op. Du kan tilføje dem under ejendelen.",
        ),
      );
    } finally {
      savingRef.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <AddItemTrigger
        itemCount={itemCount}
        includedItems={includedItems}
        extraItemPrice={extraItemPrice}
        canAddItems={canAddItems}
        free={free}
        onOpen={open}
      />


      <dialog
        ref={dialogRef}
        aria-labelledby="tilfoej-titel"
        onClick={(e) => {
          if (e.target === dialogRef.current) close();
        }}
        className="m-auto w-[min(46rem,calc(100vw-2rem))] overflow-hidden rounded-sm border-0 bg-transparent p-0 backdrop:bg-[#3d3d3d]/85"
      >
        <form
          onSubmit={handleSubmit}
          className="max-h-[90dvh] overflow-y-auto rounded-sm bg-white p-5 sm:p-8"
        >
          <div className="flex items-start justify-between gap-4">
            <h2
              id="tilfoej-titel"
              className="font-display text-[22px] font-normal text-navy sm:text-[26px]"
            >
              Tilføj ny ejendel
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Luk"
              className="text-muted transition-colors hover:text-navy"
            >
              <X className="size-5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-6 space-y-5">
            <div>
              <label htmlFor="ny-navn" className={labelClass}>
                Navn på ejendel <span className="text-orange">*</span>
              </label>
              <input
                id="ny-navn"
                name="navn"
                required
                disabled={pending}
                placeholder={'f.eks. MacBook Pro 14"'}
                className={`h-11 ${fieldClass}`}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ny-maerke" className={labelClass}>
                  Mærke / fabrikant
                </label>
                <input
                  id="ny-maerke"
                  name="maerke"
                  disabled={pending}
                  placeholder="f.eks. Apple"
                  className={`h-11 ${fieldClass}`}
                />
              </div>
              <div>
                <label htmlFor="ny-kategori" className={labelClass}>
                  Kategori
                </label>
                <CategoryCombobox
                  categories={categories}
                  value={category}
                  onChange={setCategory}
                  disabled={pending}
                />
              </div>
            </div>

            <div>
              <label htmlFor="ny-beskrivelse" className={labelClass}>
                Beskrivelse
              </label>
              <textarea
                id="ny-beskrivelse"
                name="beskrivelse"
                rows={4}
                disabled={pending}
                placeholder="Farve, model, størrelse, særlige kendetegn…"
                className={`resize-y py-3 ${fieldClass}`}
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-4">
                <span className={labelClass}>Serienumre</span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setSerials((s) => [...s, ""])}
                  className="inline-flex items-center gap-1 text-[14px] font-semibold text-orange hover:text-orange-dark disabled:opacity-60"
                >
                  <Plus className="size-3.5" strokeWidth={2.5} />
                  Tilføj serienummer
                </button>
              </div>

              <div className="mt-2 space-y-2">
                {serials.map((serial, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-[12px] text-muted">
                        SN
                      </span>
                      <input
                        value={serial}
                        disabled={pending}
                        onChange={(e) =>
                          setSerials((s) =>
                            s.map((v, i) => (i === index ? e.target.value : v)),
                          )
                        }
                        aria-label={`Serienummer ${index + 1}`}
                        placeholder="f.eks. C02GS123MDMQ"
                        className={`h-11 pl-10 font-mono ${fieldClass} mt-0`}
                      />
                    </div>
                    {serials.length > 1 && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          setSerials((s) => s.filter((_, i) => i !== index))
                        }
                        aria-label="Fjern serienummer"
                        className="text-muted hover:text-red-600 disabled:opacity-60"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <p className="mt-2 text-[13px] text-muted">
                Har genstanden flere dele med hvert sit serienummer (f.eks.
                kamera + objektiv), kan du tilføje dem alle.
              </p>
            </div>

            <div>
              <span className={labelClass}>Billeder</span>
              <p className="mt-1 text-[14px] leading-relaxed text-body">
              Brug en neutral baggrund, og tag både oversigtsbilleder og nærbilleder af særlige kendetegn som logoer, mærker, stempler og serienumre hvis du har det. Husk også unikke detaljer, der kan hjælpe med at identificere genstanden.
              </p>
              <div className="mt-2">
                <FileDropzone
                  id="ny-billeder"
                  accept="image/png,image/jpeg,image/webp"
                  maxFiles={6}
                  maxBytes={10 * MB}
                  formats="PNG, JPG, WEBP og HEIC"
                  label="Træk billeder herind, eller"
                  hint="PNG, JPG, HEIC op til 10 MB · Maks 6 billeder"
                  icon="image"
                  files={images.map((image) => image.file)}
                  onChange={handleImagesChange}
                  disabled={pending}
                  processingFiles={images
                    .filter((image) => image.status === "processing")
                    .map((image) => image.file)}
                />
              </div>
            </div>

            <div>
              <span className={labelClass}>Kvittering / dokumentation</span>
              <p className="mt-1 text-[14px] leading-relaxed text-body">
                Upload et foto eller scan af din kvittering, garantibevis eller
                forsikringsdokument. Så har du alt samlet digitalt og
                behøver ikke gemme det fysiske papir.
              </p>
              <div className="mt-2">
                <FileDropzone
                  id="ny-dokumenter"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  maxFiles={4}
                  maxBytes={10 * MB}
                  formats="PNG, JPG, WEBP, HEIC og PDF"
                  label="Træk kvitteringsfoto herind, eller"
                  hint="PNG, JPG, HEIC, PDF · Maks 4 filer"
                  icon="document"
                  files={documents}
                  onChange={setDocuments}
                  disabled={pending}
                />
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-5 text-[14px] text-red-600">
              {error}
            </p>
          )}

          <div className="mt-7 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row">
            <button
              type="submit"
              disabled={pending}
              className="h-11 rounded-sm bg-orange px-7 text-[16px] font-bold text-white transition-colors hover:bg-orange-dark disabled:opacity-70"
            >
              {pending ? "Gemmer…" : "Gem ejendel"}
            </button>
            <button
              type="button"
              onClick={close}
              disabled={pending}
              className="h-11 rounded-sm border border-line px-7 text-[16px] font-medium text-navy transition-colors hover:border-navy disabled:opacity-60"
            >
              Annuller
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
