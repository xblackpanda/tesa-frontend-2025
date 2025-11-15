"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchAnamyAreas, fetchFriendlyAreas, centroidOfArea, type Area } from "@/lib/areas";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight } from "lucide-react";

type AreasPanelProps = {
  onAreaClick?: (area: Area, center: { lat: number; lon: number }) => void;
};

const Row = ({ area, onClick }: { area: Area; onClick?: (area: Area, center: { lat: number; lon: number }) => void }) => {
  const center = useMemo(() => centroidOfArea(area.points), [area.points]);
  const handleClick = () => {
    if (center && onClick) onClick(area, center);
  };
  return (
    <button
      type="button"
      onClick={handleClick}
      className="w-full flex items-center justify-between py-2.5 px-2 rounded hover:bg-sidebar-accent/40 border-b border-sidebar-border/50 last:border-b-0 text-left"
      title="Focus map to this base"
    >
      <div className="space-y-0.5">
        <div className="text-xs font-semibold text-foreground font-mono-tactical truncate max-w-[10rem]">
          {area.name}
        </div>
        {center && (
          <div className="text-[10px] text-muted-foreground font-mono-tactical">
            LAT {center.lat.toFixed(4)} · LON {center.lon.toFixed(4)}
          </div>
        )}
      </div>
      <Badge
        variant={area.kind === "FRIENDLY" ? "default" : "destructive"}
        className="font-mono-tactical text-[10px] shrink-0"
      >
        {area.kind === "FRIENDLY" ? "FRIENDLY" : "ENEMY"}
      </Badge>
    </button>
  );
};

export const AreasPanel = ({ onAreaClick }: AreasPanelProps) => {
  const friendly = useQuery({ queryKey: ["areas", "friendly"], queryFn: fetchFriendlyAreas, staleTime: 5_000 });
  const anamy = useQuery({ queryKey: ["areas", "anamy"], queryFn: fetchAnamyAreas, staleTime: 5_000 });

  const [friendlyPage, setFriendlyPage] = useState(0);
  const [anamyPage, setAnamyPage] = useState(0);

  const ITEMS_PER_PAGE = 3;

  // Limit to 5 items and paginate
  const friendlyItems = useMemo(() => {
    const limited = (friendly.data ?? []).slice(0, 5);
    const start = friendlyPage * ITEMS_PER_PAGE;
    return limited.slice(start, start + ITEMS_PER_PAGE);
  }, [friendly.data, friendlyPage]);

  const anamyItems = useMemo(() => {
    const limited = (anamy.data ?? []).slice(0, 5);
    const start = anamyPage * ITEMS_PER_PAGE;
    return limited.slice(start, start + ITEMS_PER_PAGE);
  }, [anamy.data, anamyPage]);

  const friendlyTotal = Math.min((friendly.data ?? []).length, 5);
  const anamyTotal = Math.min((anamy.data ?? []).length, 5);

  const friendlyTotalPages = Math.ceil(friendlyTotal / ITEMS_PER_PAGE);
  const anamyTotalPages = Math.ceil(anamyTotal / ITEMS_PER_PAGE);

  const showFriendlyPagination = friendlyTotal > 3;
  const showAnamyPagination = anamyTotal > 3;

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-sidebar-border">
        <div className="text-xs text-muted-foreground font-mono-tactical mb-1">AREAS</div>
        <div className="text-sm font-bold text-primary glow-tactical">SITUATION OVERVIEW</div>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          <Card>
            <CardHeader className="py-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-mono-tactical text-muted-foreground">
                  FRIENDLY BASES ({friendlyTotal})
                </CardTitle>
                {showFriendlyPagination && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setFriendlyPage(p => Math.max(0, p - 1))}
                      disabled={friendlyPage === 0}
                      className="p-1 hover:bg-sidebar-accent rounded disabled:opacity-30 disabled:cursor-not-allowed"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="w-3 h-3" />
                    </button>
                    <span className="text-[10px] font-mono-tactical text-muted-foreground min-w-[3rem] text-center">
                      {friendlyPage + 1}/{friendlyTotalPages}
                    </span>
                    <button
                      onClick={() => setFriendlyPage(p => Math.min(friendlyTotalPages - 1, p + 1))}
                      disabled={friendlyPage >= friendlyTotalPages - 1}
                      className="p-1 hover:bg-sidebar-accent rounded disabled:opacity-30 disabled:cursor-not-allowed"
                      aria-label="Next page"
                    >
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="py-2 min-h-[100px]">
              {friendly.isLoading && <div className="text-xs text-muted-foreground font-mono-tactical">Loading…</div>}
              {friendly.error && (
                <div className="text-xs text-alert font-mono-tactical">Failed to load friendly areas</div>
              )}
              {friendlyItems.map((a) => (
                <Row key={a.id || a.name} area={a} onClick={onAreaClick} />
              ))}
              {friendly.data && friendly.data.length === 0 && (
                <div className="text-xs text-muted-foreground font-mono-tactical">No friendly areas</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-mono-tactical text-muted-foreground">
                  ENEMY AREAS ({anamyTotal})
                </CardTitle>
                {showAnamyPagination && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setAnamyPage(p => Math.max(0, p - 1))}
                      disabled={anamyPage === 0}
                      className="p-1 hover:bg-sidebar-accent rounded disabled:opacity-30 disabled:cursor-not-allowed"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="w-3 h-3" />
                    </button>
                    <span className="text-[10px] font-mono-tactical text-muted-foreground min-w-[3rem] text-center">
                      {anamyPage + 1}/{anamyTotalPages}
                    </span>
                    <button
                      onClick={() => setAnamyPage(p => Math.min(anamyTotalPages - 1, p + 1))}
                      disabled={anamyPage >= anamyTotalPages - 1}
                      className="p-1 hover:bg-sidebar-accent rounded disabled:opacity-30 disabled:cursor-not-allowed"
                      aria-label="Next page"
                    >
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="py-2 min-h-[100px]">
              {anamy.isLoading && <div className="text-xs text-muted-foreground font-mono-tactical">Loading…</div>}
              {anamy.error && (
                <div className="text-xs text-alert font-mono-tactical">Failed to load enemy areas</div>
              )}
              {anamyItems.map((a) => (
                <Row key={a.id || a.name} area={a} onClick={onAreaClick} />
              ))}
              {anamy.data && anamy.data.length === 0 && (
                <div className="text-xs text-muted-foreground font-mono-tactical">No enemy areas</div>
              )}
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </div>
  );
};

export default AreasPanel;
