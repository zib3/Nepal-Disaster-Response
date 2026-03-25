import { useEffect, useMemo, useState } from "react";
import {
  useListAlerts,
  useCreateAlert,
  useAckAlert,
  useExportAlertsCsv,
  useImportAlertsCsv,
  getExportAlertsCsvQueryKey,
  getListAlertsQueryKey,
  type Alert,
  type AckAlertBodyStatus,
} from "@workspace/api-client-react";
import { getAuthHeaders } from "@/lib/utils";
import { Card, Badge, Button, Modal, Input, Label } from "@/components/ui-elements";
import { Plus, Search, AlertCircle, MapPin, Calendar } from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { socketService } from "@/services/socketService";

export default function Alerts() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  const cacheKey = "offline_cache_alerts";
  const cachedAlertsResponse = useMemo(() => {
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

  const { data, isLoading } = useListAlerts({
    request: getAuthHeaders(),
    query: {
      enabled: isOnline,
      queryKey: getListAlertsQueryKey(),
    },
  });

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
  
  const alerts = ((isOnline ? data?.data : cachedAlertsResponse?.data) ?? []) as Alert[];
  const filteredAlerts = alerts.filter(a => 
    a.type.toLowerCase().includes(search.toLowerCase()) || 
    a.location.toLowerCase().includes(search.toLowerCase())
  );

  const showLoading = isOnline && isLoading;

  useEffect(() => {
    if (!isOnline || !data) return;
    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch {
      // Ignore quota errors for MVP offline demo
    }
  }, [isOnline, data]);

  const createMutation = useCreateAlert({
    request: getAuthHeaders(),
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
        setIsModalOpen(false);
      }
    }
  });

  const ackMutation = useAckAlert({
    request: getAuthHeaders(),
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
        queryClient.invalidateQueries({ queryKey: ["/api/alerts/recent"] });
      }
    }
  });

  const [ackStatusById, setAckStatusById] = useState<Record<number, AckAlertBodyStatus>>({});

  const [isImportCsvOpen, setIsImportCsvOpen] = useState(false);
  const [importCsvText, setImportCsvText] = useState("");

  const { refetch: exportAlertsCsv, isFetching: exportingAlerts } = useExportAlertsCsv({
    request: getAuthHeaders(),
    query: { enabled: false, queryKey: getExportAlertsCsvQueryKey() },
  });

  const importAlertsCsvMutation = useImportAlertsCsv({
    request: getAuthHeaders(),
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
        queryClient.invalidateQueries({ queryKey: ["/api/alerts/recent"] });
        setIsImportCsvOpen(false);
        setImportCsvText("");
      },
    },
  });

  // Realtime refresh for acknowledgements performed from other clients.
  useEffect(() => {
    const onAlertUpdated = () => {
      queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/alerts/recent"] });
    };

    socketService.on("alert-updated", onAlertUpdated);
    return () => {
      socketService.off("alert-updated", onAlertUpdated);
    };
  }, [queryClient]);

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isOnline) return;
    const fd = new FormData(e.currentTarget);
    const latRaw = fd.get("lat");
    const lngRaw = fd.get("lng");
    const lat = typeof latRaw === "string" && latRaw.trim() !== "" ? Number(latRaw) : null;
    const lng = typeof lngRaw === "string" && lngRaw.trim() !== "" ? Number(lngRaw) : null;
    createMutation.mutate({
      data: {
        type: fd.get("type") as string,
        location: fd.get("location") as string,
        affected: parseInt(fd.get("affected") as string, 10) || 0,
        severity: fd.get("severity") as any,
        status: fd.get("status") as any,
        message: fd.get("message") as string,
        lat,
        lng,
      }
    });
  };

  return (
    <div className="space-y-6 pb-8 h-full flex flex-col">
      {!isOnline && (
        <div className="w-full p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-sm">
          Offline (read-only). Enable internet to acknowledge or create alerts.
        </div>
      )}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Active Alerts</h1>
          <p className="text-muted-foreground mt-1">Manage and monitor ongoing emergency alerts.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={async () => {
              const res = await exportAlertsCsv();
              const csv = res.data;
              if (!csv) return;
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "alerts.csv";
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
            }}
            disabled={!isOnline || exportingAlerts}
          >
            Export CSV
          </Button>

          <Button
            variant="outline"
            onClick={() => setIsImportCsvOpen(true)}
            disabled={!isOnline || exportingAlerts}
          >
            Import CSV
          </Button>

          <Button
            onClick={() => setIsModalOpen(true)}
            className="gap-2"
            disabled={!isOnline}
          >
            <Plus className="h-4 w-4" /> Issue New Alert
          </Button>
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden border-border/50">
        <div className="p-4 border-b border-border/50 bg-secondary/20 flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search alerts by type or location..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-background/50 border-border"
            />
          </div>
        </div>

        <div className="flex-1 overflow-auto p-0">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-secondary/50 sticky top-0 z-10">
              <tr>
                <th className="px-6 py-4 font-medium">Alert Details</th>
                <th className="px-6 py-4 font-medium">Severity</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Affected</th>
                <th className="px-6 py-4 font-medium">Issued At</th>
                <th className="px-6 py-4 font-medium">Acknowledge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {showLoading ? (
                <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Loading alerts...</td></tr>
              ) : filteredAlerts.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No alerts found.</td></tr>
              ) : (
                filteredAlerts.map(alert => (
                  <tr key={alert.id} className="hover:bg-secondary/30 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-foreground flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 text-primary" />
                        {alert.type}
                      </div>
                      <div className="text-muted-foreground flex items-center gap-1 mt-1 text-xs">
                        <MapPin className="h-3 w-3" /> {alert.location}
                      </div>
                    </td>
                    <td className="px-6 py-4"><Badge variant={alert.severity}>{alert.severity}</Badge></td>
                    <td className="px-6 py-4"><Badge variant={alert.status}>{alert.status}</Badge></td>
                    <td className="px-6 py-4 font-medium">{alert.affected.toLocaleString()}</td>
                    <td className="px-6 py-4 text-muted-foreground flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      {format(new Date(alert.issuedAt), "MMM d, yyyy HH:mm")}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <select
                          className="h-10 rounded-md border border-border bg-background px-2 text-sm"
                          value={ackStatusById[alert.id] ?? alert.status}
                          onChange={(e) =>
                            setAckStatusById((prev) => ({ ...prev, [alert.id]: e.target.value as AckAlertBodyStatus }))
                          }
                          disabled={!isOnline}
                        >
                          {["Active", "Monitoring", "Advisory", "Resolved"].map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          onClick={() => {
                            if (!isOnline) return;
                            ackMutation.mutate({
                              id: alert.id,
                              data: { status: (ackStatusById[alert.id] ?? alert.status) as AckAlertBodyStatus },
                            });
                          }}
                          disabled={!isOnline || ackMutation.isPending}
                        >
                          Acknowledge
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal isOpen={isImportCsvOpen} onClose={() => setIsImportCsvOpen(false)} title="Import Alerts CSV">
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            Upload or paste CSV text using the strict format required by the backend.
          </div>

          <div className="space-y-2">
            <Label>Upload .csv file</Label>
            <input
              type="file"
              accept=".csv,text/csv"
              className="block w-full text-sm text-muted-foreground"
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0];
                if (!file) return;
                setImportCsvText(await file.text());
              }}
              disabled={!isOnline}
            />
          </div>

          <div className="space-y-2">
            <Label>CSV Payload</Label>
            <textarea
              value={importCsvText}
              onChange={(e) => setImportCsvText(e.target.value)}
              className="w-full min-h-[160px] rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              placeholder="Paste CSV here..."
            />
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setIsImportCsvOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() =>
                importAlertsCsvMutation.mutate({
                  data: { csv: importCsvText },
                })
              }
              disabled={!isOnline || !importCsvText.trim() || importAlertsCsvMutation.isPending}
              isLoading={importAlertsCsvMutation.isPending}
            >
              Import
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Issue New Alert">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Incident Type *</Label>
              <Input name="type" placeholder="e.g. Earthquake, Flood" required />
            </div>
            <div className="space-y-2">
              <Label>Location *</Label>
              <Input name="location" placeholder="e.g. Kathmandu, Pokhara" required />
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Severity *</Label>
              <select name="severity" className="flex h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <option value="High">High</option>
                <option value="Critical">Critical</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Status *</Label>
              <select name="status" className="flex h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <option value="Active">Active</option>
                <option value="Monitoring">Monitoring</option>
                <option value="Advisory">Advisory</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Est. Affected *</Label>
              <Input name="affected" type="number" min="0" defaultValue="0" required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Latitude (optional)</Label>
              <Input name="lat" type="number" step="any" placeholder="e.g. 27.7172" />
            </div>
            <div className="space-y-2">
              <Label>Longitude (optional)</Label>
              <Input name="lng" type="number" step="any" placeholder="e.g. 85.3240" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Public Message / Details</Label>
            <textarea 
              name="message" 
              className="flex min-h-[80px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              placeholder="Describe the situation..."
            />
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!isOnline} isLoading={createMutation.isPending}>Issue Alert</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
