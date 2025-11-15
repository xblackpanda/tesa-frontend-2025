'use client'

import { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { DetectionProvider } from "@/providers/detection-provider";
import { MapStyleProvider } from "@/providers/map-style-provider";
import { AlertProvider } from "@/providers/alert-provider";
import { WaypointProvider } from "@/providers/waypoint-provider";

const queryClient = new QueryClient();

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <DetectionProvider>
          <MapStyleProvider>
            <AlertProvider>
              <WaypointProvider>
                <Toaster />
                <Sonner position="top-right" offset={64} />
                {children}
              </WaypointProvider>
            </AlertProvider>
          </MapStyleProvider>
        </DetectionProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

