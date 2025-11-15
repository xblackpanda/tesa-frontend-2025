'use client'

import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/sonner";
import { Waypoint } from "@/types/waypoint";
import { Trash2, Plus, Edit2, Navigation, MapPin, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useWaypoints } from "@/providers/waypoint-provider";
import { sendDroneMove, sendDroneMoveBatch } from "@/lib/api/drones";

export default function WaypointPanel({ 
  onWaypointClick,
  onAddWaypointClick,
  selectedDroneId
}: { 
  onWaypointClick?: (waypoint: Waypoint) => void;
  onAddWaypointClick?: () => void;
  selectedDroneId?: string | null;
}) {
  const { waypoints, addWaypoint, updateWaypoint, deleteWaypoint, clearWaypoints, reorderWaypoints } = useWaypoints();
  const [editingWaypoint, setEditingWaypoint] = useState<Waypoint | null>(null);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [formData, setFormData] = useState({ name: "", lat: "", lon: "", alt: "50" });
  const [isSending, setIsSending] = useState(false);

  const handleAdd = () => {
    if (!selectedDroneId) {
      toast.error("กรุณาเลือกโดรนก่อน");
      return;
    }
    setEditingWaypoint(null);
    setFormData({ name: "", lat: "", lon: "", alt: "50" });
    onAddWaypointClick?.();
  };

  const handleEdit = (waypoint: Waypoint) => {
    setEditingWaypoint(waypoint);
    setFormData({
      name: waypoint.name,
      lat: waypoint.lat.toString(),
      lon: waypoint.lon.toString(),
      alt: waypoint.alt.toString(),
    });
    setShowEditDialog(true);
  };

  const handleDelete = (id: string) => {
    deleteWaypoint(id);
    toast.success("Waypoint deleted");
  };

  const handleSave = async () => {
    if (!selectedDroneId) {
      toast.error("กรุณาเลือกโดรนก่อน");
      return;
    }

    if (isSending) {
      return; // Prevent multiple submissions
    }

    const lat = parseFloat(formData.lat);
    const lon = parseFloat(formData.lon);
    const alt = parseFloat(formData.alt);

    if (isNaN(lat) || lat < -90 || lat > 90) {
      toast.error("Latitude ไม่ถูกต้อง (-90 ถึง 90)");
      return;
    }
    if (isNaN(lon) || lon < -180 || lon > 180) {
      toast.error("Longitude ไม่ถูกต้อง (-180 ถึง 180)");
      return;
    }
    if (isNaN(alt) || alt < 0) {
      toast.error("Altitude ต้องมากกว่าหรือเท่ากับ 0");
      return;
    }

    setIsSending(true);

    try {
      // Default speed: 5 m/s (18 km/h)
      const speedMS = 5;

      // Add new waypoint to local state first
      const markerName = `Marker ${waypoints.length + 1}`;
      const newWaypoint = addWaypoint({
        name: markerName,
        lat,
        lon,
        alt,
      });
      
      console.log("Added waypoint:", newWaypoint);
      console.log("Current waypoints count:", waypoints.length + 1);

      // Send single waypoint using move API
      try {
        await sendDroneMove(selectedDroneId, {
          lat,
          lon,
          alt_m: alt,
          speed_m_s: speedMS,
        });
        toast.success("เพิ่ม Waypoint และส่งไปยังโดรนสำเร็จ");
      } catch (apiError: any) {
        // Even if API fails, waypoint is already added locally
        console.warn("API call failed but waypoint added locally:", apiError);
        toast.success("เพิ่ม Waypoint สำเร็จ (ส่งไปยังโดรนล้มเหลว)");
      }
      
      // Clear form
      setFormData({ name: "", lat: "", lon: "", alt: "50" });
    } catch (error: any) {
      console.error("Error sending waypoint:", error);
      toast.error(`ส่ง Waypoint ไม่สำเร็จ: ${error.message || "Unknown error"}`);
    } finally {
      setIsSending(false);
    }
  };

  const handleReorder = (id: string, direction: "up" | "down") => {
    const index = waypoints.findIndex((w) => w.id === id);
    if (index === -1) return;

    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= waypoints.length) return;

    const updated = [...waypoints];
    [updated[index], updated[newIndex]] = [updated[newIndex], updated[index]];
    const reordered = updated.map((w, idx) => ({ ...w, order: idx }));
    reorderWaypoints(reordered);
  };

  const handleClearAll = () => {
    if (confirm("Delete all waypoints?")) {
      clearWaypoints();
      toast.success("All waypoints cleared");
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-sidebar-border">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-mono-tactical text-foreground flex items-center gap-1.5">
            <Navigation className="w-4 h-4" />
            WAYPOINTS ({waypoints.length})
          </h3>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Warning message when no drone selected */}
        {!selectedDroneId && (
          <div className="p-3 border border-destructive/50 bg-destructive/10 rounded-md flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
            <span className="text-xs text-destructive font-mono-tactical">
              กรุณาเลือกโดรนจากแผนที่
            </span>
          </div>
        )}

        {/* Add Waypoint Form */}
        {selectedDroneId && (
          <div className="space-y-3">
            <div>
              <Label htmlFor="add-lat" className="text-xs font-mono-tactical text-foreground">
                Latitude
              </Label>
              <Input
                id="add-lat"
                type="number"
                step="any"
                value={formData.lat}
                onChange={(e) => setFormData({ ...formData, lat: e.target.value })}
                placeholder="14.297567"
                className="font-mono-tactical mt-1"
              />
            </div>
            <div>
              <Label htmlFor="add-lon" className="text-xs font-mono-tactical text-foreground">
                Longitude
              </Label>
              <Input
                id="add-lon"
                type="number"
                step="any"
                value={formData.lon}
                onChange={(e) => setFormData({ ...formData, lon: e.target.value })}
                placeholder="101.166279"
                className="font-mono-tactical mt-1"
              />
            </div>
            <div>
              <Label htmlFor="add-alt" className="text-xs font-mono-tactical text-foreground">
                Altitude (m)
              </Label>
              <Input
                id="add-alt"
                type="number"
                step="any"
                value={formData.alt}
                onChange={(e) => setFormData({ ...formData, alt: e.target.value })}
                placeholder="50"
                className="font-mono-tactical mt-1"
              />
            </div>
            <Button
              onClick={handleSave}
              disabled={isSending}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-mono-tactical disabled:opacity-50"
            >
              <Plus className="w-4 h-4 mr-2" />
              {isSending ? "กำลังส่ง..." : "เพิ่ม Waypoint"}
            </Button>
          </div>
        )}

        {/* Waypoints List - Always show if there are waypoints */}
        {waypoints.length > 0 ? (
          <div className="space-y-2">
            {waypoints.map((wp, idx) => (
              <Card
                key={wp.id}
                className="p-2 bg-card/50 border-tactical-grid hover:border-primary/50 transition-colors cursor-pointer"
                onClick={() => onWaypointClick?.(wp)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <MapPin className="w-3 h-3 text-primary flex-shrink-0" />
                      <span className="text-xs font-mono-tactical text-foreground font-semibold truncate">
                        {wp.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground">#{idx + 1}</span>
                    </div>
                    <div className="text-[10px] font-mono-tactical text-muted-foreground space-y-0.5">
                      <div>Lat: {wp.lat.toFixed(6)}</div>
                      <div>Lon: {wp.lon.toFixed(6)}</div>
                      <div>Alt: {wp.alt.toFixed(0)} m</div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEdit(wp);
                      }}
                      size="sm"
                      variant="ghost"
                      className="h-5 w-5 p-0"
                    >
                      <Edit2 className="w-3 h-3" />
                    </Button>
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(wp.id);
                      }}
                      size="sm"
                      variant="ghost"
                      className="h-5 w-5 p-0 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
                {waypoints.length > 1 && (
                  <div className="flex gap-1 mt-2 pt-2 border-t border-tactical-grid">
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleReorder(wp.id, "up");
                      }}
                      disabled={idx === 0}
                      size="sm"
                      variant="ghost"
                      className="h-5 px-2 text-[10px] flex-1"
                    >
                      ↑ UP
                    </Button>
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleReorder(wp.id, "down");
                      }}
                      disabled={idx === waypoints.length - 1}
                      size="sm"
                      variant="ghost"
                      className="h-5 px-2 text-[10px] flex-1"
                    >
                      ↓ DOWN
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        ) : selectedDroneId ? (
          <div className="text-center text-xs text-muted-foreground py-8 font-mono-tactical">
            ไม่มี waypoint
          </div>
        ) : null}
      </div>

      {waypoints.length > 0 && selectedDroneId && (
        <div className="p-2 border-t border-sidebar-border space-y-2">
          <Button
            onClick={async () => {
              if (isSending || !selectedDroneId) return;
              setIsSending(true);
              try {
                const speedMS = 5;
                await sendDroneMoveBatch(selectedDroneId, {
                  waypoints: waypoints.map(wp => ({
                    lat: wp.lat,
                    lon: wp.lon,
                    alt_m: wp.alt,
                  })),
                  speed_m_s: speedMS,
                });
                toast.success("ส่ง Waypoints ทั้งหมดไปยังโดรนสำเร็จ");
              } catch (error: any) {
                console.error("Error sending waypoints:", error);
                toast.error(`ส่ง Waypoints ไม่สำเร็จ: ${error.message || "Unknown error"}`);
              } finally {
                setIsSending(false);
              }
            }}
            disabled={isSending}
            size="sm"
            className="w-full text-xs bg-primary hover:bg-primary/90 disabled:opacity-50"
          >
            {isSending ? "กำลังส่ง..." : "ส่ง Waypoints ทั้งหมด"}
          </Button>
          <Button
            onClick={handleClearAll}
            variant="destructive"
            size="sm"
            className="w-full text-xs"
          >
            Clear All
          </Button>
        </div>
      )}

      {/* Edit/Add Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono-tactical">
              {editingWaypoint ? "Edit Waypoint" : "Add Waypoint"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="name" className="text-xs font-mono-tactical">
                Name
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Waypoint name"
                className="font-mono-tactical"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="lat" className="text-xs font-mono-tactical">
                  Latitude
                </Label>
                <Input
                  id="lat"
                  type="number"
                  step="any"
                  value={formData.lat}
                  onChange={(e) => setFormData({ ...formData, lat: e.target.value })}
                  placeholder="13.7563"
                  className="font-mono-tactical"
                />
              </div>
              <div>
                <Label htmlFor="lon" className="text-xs font-mono-tactical">
                  Longitude
                </Label>
                <Input
                  id="lon"
                  type="number"
                  step="any"
                  value={formData.lon}
                  onChange={(e) => setFormData({ ...formData, lon: e.target.value })}
                  placeholder="100.5018"
                  className="font-mono-tactical"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="alt" className="text-xs font-mono-tactical">
                Altitude (meters)
              </Label>
              <Input
                id="alt"
                type="number"
                step="any"
                value={formData.alt}
                onChange={(e) => setFormData({ ...formData, alt: e.target.value })}
                placeholder="100"
                className="font-mono-tactical"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

