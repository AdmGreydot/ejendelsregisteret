import { Navbar } from "../components/Navbar";
import SearchNav from "../components/search/SearchNav";
import SearchUses from "../components/search/SearchUses";


export default async function SearchLayout({ children }: LayoutProps<"/">) {
    return (
        <>
        <Navbar />
        <main className="flex-1 bg-mist">
            <div className="mx-auto max-w-2xl px-6 py-8">
                <SearchNav />
                {children}
                <SearchUses />
            </div>
        </main>
        </>
    );
}
