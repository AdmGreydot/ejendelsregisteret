export type Match = {
    item_id: string;
    name: string;
    description: string | null;
    status: "registered" | "lost" | "stolen";
    brand: string | null;
    category: string | null;
    status_changed_at: string | null;
    image_paths: string[];
};