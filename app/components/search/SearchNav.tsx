"use client";

import { isActivePath } from "@/lib/nav";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SearchNav(){
    const pathname = usePathname();
    return (
        <div className="flex mx-auto justify-center items-center mt-5 mb-10">
            <Link href="/find-ejendele" className={`py-2.5 px-8 rounded-l-4xl max-[380px]:px-3 ${
                isActivePath(pathname, "/find-ejendele")
                ? "bg-orange text-white"
                : "bg-white hover:bg-orange-dark hover:text-white"
            }`}>Find ejendele</Link>
            <Link href="/serienummer" className={`py-2.5 px-8 rounded-r-4xl max-[380px]:px-3 ${
                isActivePath(pathname, "/serienummer")
                ? "bg-orange text-white"
                : "bg-white hover:bg-orange-dark hover:text-white"
            }`}>Tjek serienummer</Link>
        </div>
    );
}