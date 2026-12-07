'use client';
import Image from "next/image";
import { useState } from "react";
import Lightbox from "./Lightbox";


export default function ImageGallery({images, itemClasses, wrapClasses}:
    {
        images:string[]|{path:string,url:string}[];
        itemClasses?:string;
        wrapClasses?:string;
    }
){
    const galleryImages = images.map((img) =>
        typeof img === "string"
          ? { path: img, url: img }
          : img
    );
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const isOpen = activeIndex !== null;
    function handleNext() {
        if (isOpen) {
            setActiveIndex(prev =>
                prev === galleryImages.length - 1 ? 0 : prev! + 1
            );
        }
    }
    
    function handlePrev() {
        if (isOpen) {
            setActiveIndex(prev =>
                prev === 0 ? galleryImages.length - 1 : prev! - 1
            );
        }
    }
    return (<>
        <ul className={`${wrapClasses ?? "flex flex-wrap gap-3 border-t border-line px-6 py-5"}`}>
          {galleryImages.map((img, i) => (
            <li
              key={img.path}
              className={`${itemClasses ?? "relative size-28 overflow-hidden rounded-sm bg-mist"}`}
            >
                <button type="button" onClick={()=>(setActiveIndex(i))} className="absolute inset-0 size-full cursor-pointer">
                    <Image
                        src={img.url}
                        alt={`billede ${i + 1}`}
                        fill
                        sizes="112px"
                        className="object-cover"
                    />
                </button>
            </li>
          ))}
        </ul>
        {(isOpen && galleryImages[activeIndex]) && 
            <Lightbox  
            count={galleryImages.length}
            currentIndex={activeIndex + 1}
            image={galleryImages[activeIndex].url}
            onClose={()=>setActiveIndex(null)}
            onNext={handleNext}
            onPrev={handlePrev}
            />
        }
        
    </>);
}