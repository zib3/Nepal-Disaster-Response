import { useEffect, useMemo, useState } from "react";
import { useListNotifications, useMarkNotificationRead, getListNotificationsQueryKey, type Notification } from "@workspace/api-client-react";
import { getAuthHeaders } from "@/lib/utils";
import { Card, Badge, Button } from "@/components/ui-elements";
import { Bell, CheckCircle2, Info } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { socketService } from "@/services/socketService";

function renderNotificationTitle(n: Notification) {
  const metaType = (n.metadata as any)?.type;
  if (metaType && typeof metaType === "string") return metaType;
  return n.type;
}

export default function Notifications() {
  const queryClient = useQueryClient();

  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  const cacheKey = "offline_cache_notifications";
  const cachedNotificationsResponse = useMemo(() => {
    if (isOnline) return null;
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(cacheKey);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, [isOnline]);

  const { data, isLoading } = useListNotifications({
    request: getAuthHeaders(),
    query: {
      enabled: isOnline,
      queryKey: getListNotificationsQueryKey(),
    },
  });

  const notifications = ((isOnline ? data?.data : cachedNotificationsResponse?.data) ?? []) as Notification[];
  const showLoading = isOnline && isLoading;

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!isOnline || !data) return;
    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch {
      // Ignore quota errors for MVP offline demo
    }
  }, [isOnline, data]);

  const markReadMutation = useMarkNotificationRead({
    request: getAuthHeaders(),
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      },
    },
  });

  useEffect(() => {
    const onNotificationNew = () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
    };
    socketService.on("notification-new", onNotificationNew);
    return () => {
      socketService.off("notification-new", onNotificationNew);
    };
  }, [queryClient]);

  return (
    <div className="space-y-6 pb-8 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Notifications</h1>
          <p className="text-muted-foreground mt-1">Alert activity and updates assigned to you.</p>
        </div>
        {!isOnline && (
          <div className="text-sm text-yellow-500 border border-yellow-500/20 bg-yellow-500/10 rounded-lg px-3 py-2">
            Offline (read-only)
          </div>
        )}
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden border-border/50">
        <div className="p-4 border-b border-border/50 bg-secondary/20 flex items-center gap-4">
          <div className="relative flex items-center gap-2 text-sm text-muted-foreground">
            <Bell className="h-4 w-4" />
            Showing updates for your account
          </div>
        </div>

        <div className="flex-1 overflow-auto p-0">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-secondary/50 sticky top-0 z-10">
              <tr>
                <th className="px-6 py-4 font-medium">Type</th>
                <th className="px-6 py-4 font-medium">Details</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Time</th>
                <th className="px-6 py-4 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {showLoading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    Loading notifications...
                  </td>
                </tr>
              ) : notifications.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    No notifications yet.
                  </td>
                </tr>
              ) : (
                notifications.map((n) => (
                  <tr key={n.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Info className="h-4 w-4 text-primary" />
                        <span className="font-semibold">{renderNotificationTitle(n)}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {typeof (n.metadata as any)?.location === "string" ? (
                        <span>{(n.metadata as any).location}</span>
                      ) : (
                        <span className="text-muted-foreground">{n.entityType}</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {n.isRead ? (
                        <Badge variant="secondary">Read</Badge>
                      ) : (
                        <Badge variant="outline">Unread</Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={n.isRead || !isOnline || markReadMutation.isPending}
                        onClick={() => markReadMutation.mutate({ id: n.id })}
                        className="gap-2"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {n.isRead ? "Read" : "Mark read"}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

