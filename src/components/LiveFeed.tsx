'use client'

import { useMemo, useState } from "react";
import { useDetectionStream } from "@/providers/detection-provider";
import type { StreamStatus } from "@/types/detection";
import type { FrameMeta } from "@/types/stream";

const statusBadge: Record<
  StreamStatus,
  { label: string; color: string; text: string }
> = {
  live: { label: "LIVE", color: "bg-success", text: "text-success" },
  connecting: { label: "SYNC", color: "bg-warning", text: "text-warning" },
  error: { label: "ERR", color: "bg-alert", text: "text-alert" },
  unavailable: {
    label: "OFF",
    color: "bg-muted-foreground",
    text: "text-muted-foreground",
  },
};

export const LiveFeed = () => {
  const {
    status: detectionStatus,
    lastFrameBySource,
    lastFrameMetaBySource,
    wsUrl,
  } = useDetectionStream();

  const [isExpanded, setIsExpanded] = useState(false);

  const videoStatus: StreamStatus = wsUrl ? detectionStatus : "unavailable";

  const primaryStream = useMemo(() => {
    let candidate: { sourceId: string; imageUrl: string; meta?: FrameMeta } | null = null;
    for (const [sourceId, imageUrl] of Object.entries(lastFrameBySource)) {
      if (!imageUrl) continue;
      const meta = lastFrameMetaBySource[sourceId];
      if (!candidate) {
        candidate = { sourceId, imageUrl, meta };
        continue;
      }
      const candidateTs = candidate.meta?.timestamp
        ? new Date(candidate.meta.timestamp).getTime()
        : 0;
      const nextTs = meta?.timestamp ? new Date(meta.timestamp).getTime() : 0;
      if (nextTs > candidateTs) {
        candidate = { sourceId, imageUrl, meta };
      }
    }
    return candidate;
  }, [lastFrameBySource, lastFrameMetaBySource]);

  const badge = statusBadge[videoStatus] ?? statusBadge.unavailable;
  const timestampLabel =
    primaryStream?.meta?.timestamp
      ? new Date(primaryStream.meta.timestamp).toLocaleTimeString()
      : null;

  return (
    <div 
      className={`absolute bottom-4 right-4 transition-all duration-300 ${
        isExpanded ? 'w-96 sm:w-[28rem] md:w-[32rem]' : 'w-56 sm:w-64'
      }`}
    >
      <div 
        className="relative w-full aspect-video border border-tactical-grid bg-black/80 overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {primaryStream?.imageUrl ? (
          <img
            src={primaryStream.imageUrl}
            alt={`Live stream from ${primaryStream.sourceId}`}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[10px] font-mono-tactical text-muted-foreground">
            {videoStatus === "connecting"
              ? "LINKING..."
              : "NO SIGNAL"}
          </div>
        )}

        {primaryStream?.sourceId && (
          <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/70 text-[10px] font-mono-tactical text-muted-foreground">
            {primaryStream.sourceId.toUpperCase()}
          </div>
        )}

        {timestampLabel && (
          <div className="absolute top-8 left-2 px-2 py-0.5 bg-black/70 text-[10px] font-mono-tactical text-muted-foreground">
            TIME {timestampLabel}
          </div>
        )}

        {videoStatus === "live" && (
          <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 bg-success/80">
            <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            <span className="text-[10px] font-mono-tactical text-white font-bold">
              LIVE
            </span>
          </div>
        )}

        {/* Click to expand/collapse hint */}
        <div className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/70 text-[10px] font-mono-tactical text-muted-foreground">
          {isExpanded ? "CLICK TO MAKE SMALL" : "CLICK TO MAKE BIG"}
        </div>
      </div>
    </div>
  );
};
