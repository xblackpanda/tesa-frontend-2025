'use client'

import { useMemo } from 'react';
import { useWsStream } from '@/hooks/use-ws-stream';
import type { FrameMeta } from '@/types/stream';

interface StreamGridProps {
  wsUrl?: string;
}

export function StreamGrid({ wsUrl }: StreamGridProps) {
  const { imagesBySource, metaBySource, status } = useWsStream(wsUrl);

  // Convert Maps to arrays for rendering
  const sources = useMemo(() => {
    const sourceIds = new Set<string>();
    imagesBySource.forEach((_, sourceId) => sourceIds.add(sourceId));
    metaBySource.forEach((_, sourceId) => sourceIds.add(sourceId));
    
    return Array.from(sourceIds).map((sourceId) => ({
      sourceId,
      imageUrl: imagesBySource.get(sourceId),
      meta: metaBySource.get(sourceId),
    }));
  }, [imagesBySource, metaBySource]);

  if (sources.length === 0) {
    return (
      <div className="p-4 border border-tactical-grid bg-card/80 backdrop-blur">
        <div className="text-sm font-mono-tactical text-muted-foreground">
          {status === 'connecting' ? 'CONNECTING...' : 
           status === 'error' ? 'CONNECTION ERROR' : 
           'NO STREAMS ACTIVE'}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 border border-tactical-grid bg-card/80 backdrop-blur">
      <div className="mb-4">
        <div className="text-xs font-mono-tactical text-muted-foreground mb-1">
          STREAM STATUS: {status.toUpperCase()}
        </div>
        <div className="text-xs font-mono-tactical text-muted-foreground">
          ACTIVE SOURCES: {sources.length}
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sources.map(({ sourceId, imageUrl, meta }) => (
          <StreamSourceCard
            key={sourceId}
            sourceId={sourceId}
            imageUrl={imageUrl}
            meta={meta}
          />
        ))}
      </div>
    </div>
  );
}

interface StreamSourceCardProps {
  sourceId: string;
  imageUrl?: string;
  meta?: FrameMeta;
}

function StreamSourceCard({ sourceId, imageUrl, meta }: StreamSourceCardProps) {
  return (
    <div className="border border-tactical-grid bg-background/50 p-3 space-y-2">
      {/* Source ID Header */}
      <div className="text-xs font-mono-tactical font-semibold text-primary">
        {sourceId.toUpperCase()}
      </div>
      
      {/* Image Display */}
      <div className="relative w-full aspect-video bg-black border border-tactical-grid overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={`Stream from ${sourceId}`}
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs font-mono-tactical text-muted-foreground">
            NO FRAME
          </div>
        )}
      </div>
      
      {/* Meta Info */}
      {meta && (
        <div className="text-[10px] font-mono-tactical text-muted-foreground space-y-1">
          <div>Frame ID: {meta.frame_id}</div>
          <div>Time: {new Date(meta.timestamp).toLocaleTimeString()}</div>
          {meta.image_info && (
            <>
              {meta.image_info.width && meta.image_info.height && (
                <div>
                  Size: {meta.image_info.width} × {meta.image_info.height}
                </div>
              )}
              {meta.image_info.quality && (
                <div>Quality: {meta.image_info.quality}</div>
              )}
            </>
          )}
          {meta.objects && meta.objects.length > 0 && (
            <div>Objects: {meta.objects.length}</div>
          )}
        </div>
      )}
      
      {/* Raw Meta JSON (collapsible) */}
      {meta && (
        <details className="text-[10px] font-mono-tactical">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            Show Meta JSON
          </summary>
          <pre className="mt-1 p-2 bg-black/50 border border-tactical-grid overflow-auto max-h-32 text-[9px]">
            {JSON.stringify(meta, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}

