import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";

export default function Lightbox({
  image,
  count,
  currentIndex,
  onClose,
  onNext,
  onPrev,
}: {
  image: string;
  count: number;
  currentIndex: number;
  onClose: () => void;
  onNext: () => void;
  onPrev: () => void;
}) {
    const [isLoading, setIsLoading] = useState(true);
    const [scale, setScale] = useState(1);
    function zoomIn() {
        setScale(prev => Math.min(prev + 0.5, 3));
    }
      
    function zoomOut() {
        setScale(prev => Math.max(prev - 0.5, 1));
    }
    useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
        if (event.key === "Escape") onClose();
        if (event.key === "ArrowRight") onNext();
        if (event.key === "ArrowLeft") onPrev();
    }

    window.addEventListener("keydown", handleKeyDown);

    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose, onNext, onPrev]);
  useEffect(() => {
    setIsLoading(true);
  }, [image]);
  useEffect(() => {
    setScale(1);
  }, [image]);
  const lightboxRoot = document.getElementById("lightbox");

  if (!lightboxRoot) return null;

  return createPortal(
    <div onClick={onClose}
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-8"
    >
      <button
        onClick={onClose}
        className="absolute right-5 top-5 z-10 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
        aria-label="Close image"
      >
        <X className="size-6" />
      </button>
      <div className="absolute bottom-5 right-5 z-20 flex items-center gap-2 rounded-full bg-black/50 p-2 text-white">

        <button
            onClick={(e) => {e.stopPropagation(); zoomOut();}}
            disabled={scale <= 1}
            className="rounded-full p-2 transition hover:bg-white/20 disabled:opacity-30"
            aria-label="Zoom out"
        >
            <ZoomOut className="size-5" />
        </button>

        <span className="min-w-12 text-center text-sm tabular-nums">
            {Math.round(scale * 100)}%
        </span>

        <button
            onClick={(e) => {e.stopPropagation(); zoomIn();}}
            disabled={scale >= 3}
            className="rounded-full p-2 transition hover:bg-white/20 disabled:opacity-30"
            aria-label="Zoom in"
        >
            <ZoomIn className="size-5" />
        </button>

        </div>
      {count > 1 && <>

        <button className="absolute right-5 top-1/2 -translate-y-1/2 z-10 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
            onClick={(e) => {e.stopPropagation(); onNext();}}
            aria-label="Next">
            <ChevronRight className="size-6" />
        </button>
        <button className="absolute left-5 top-1/2 -translate-y-1/2 z-10 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
            onClick={(e) => {e.stopPropagation(); onPrev();}}
            aria-label="Prev">
            <ChevronLeft className="size-6" />
        </button>
      </>}
      
      <div className="absolute top-5 left-5 z-20 text-sm text-white">
        {currentIndex} / {count}
      </div>
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-6xl"
      >
        {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
            <div className="size-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        </div>
        )}
        <Image
            src={image}
            alt="Billede af genstanden"
            width={1600}
            height={1600}
            sizes="90vw"
            onLoad={() => setIsLoading(false)}
            onError={() => setIsLoading(false)}
            style={{ transform: `scale(${scale})` }}
            className="max-h-[85vh] min-h-[45vh] w-auto max-w-[90vw] object-contain"
            />
      </div>
    </div>,
    lightboxRoot
  );
}