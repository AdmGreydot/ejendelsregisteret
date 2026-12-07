import MatchCardMini from "./MatchCardMini";
import { Match } from "./match";

export default function Results({matches, imageUrls}: {
    matches: Match[];
    imageUrls: Record<string, string[]>;

  }){
    return (<>
        {matches.length > 1 && (
            <p className="rounded-sm border border-line bg-white px-5 py-4 text-[14px] leading-relaxed text-body">
              <span className="font-semibold text-navy">
                {matches.length} genstande
              </span>{" "}
              matcher din søgning. Se billederne og oplysningerne nedenfor
              for at finde den genstand, du leder efter.
            </p>
        )}
        <div className="grid grid-cols-2 gap-4">
           {matches.map((m) => (
             <MatchCardMini
               key={m.item_id}
               match={m}
               imageUrls={imageUrls[m.item_id] ?? []}
             />
           ))}
         </div>
    </>);

}