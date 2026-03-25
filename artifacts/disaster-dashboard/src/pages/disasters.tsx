import { useEffect, useMemo, useState } from "react";
import {
  useListDisasters,
  useCreateDisaster,
  useExportDisastersCsv,
  useImportDisastersCsv,
  getExportDisastersCsvQueryKey,
  getListDisastersQueryKey,
  type Disaster,
} from "@workspace/api-client-react";
import { getAuthHeaders } from "@/lib/utils";
import { Card, Badge, Button, Modal, Input, Label } from "@/components/ui-elements";
import { Plus, Search, ShieldAlert, MapPin, Calendar } from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

export default function Disasters() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  const cacheKey = "offline_cache_disasters";
  const cachedDisastersResponse = useMemo(() => {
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

  const { data, isLoading } = useListDisasters({
    request: getAuthHeaders(),
    query: {
      enabled: isOnline,
      queryKey: getListDisastersQueryKey(),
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

  const [isImportCsvOpen, setIsImportCsvOpen] = useState(false);
  const [importCsvText, setImportCsvText] = useState("");

  const { refetch: exportDisastersCsv, isFetching: exportingDisasters } = useExportDisastersCsv({
    request: getAuthHeaders(),
    query: { enabled: false, queryKey: getExportDisastersCsvQueryKey() },
  });

  const importDisastersCsvMutation = useImportDisastersCsv({
    request: getAuthHeaders(),
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/disasters"] });
        setIsImportCsvOpen(false);
        setImportCsvText("");
      },
    },
  });
  
  const disasters = ((isOnline ? data?.data : cachedDisastersResponse?.data) ?? []) as Disaster[];
  const filtered = disasters.filter(d => 
    d.type.toLowerCase().includes(search.toLowerCase()) || 
    d.location.toLowerCase().includes(search.toLowerCase())
  );

  const showLoading = isOnline && isLoading;

  const createMutation = useCreateDisaster({
    request: getAuthHeaders(),
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/disasters"] });
        setIsModalOpen(false);
      }
    }
  });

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
        description: fd.get("description") as string,
        lat,
        lng,
      }
    });
  };

  return (
    <div className="space-y-6 pb-8 h-full flex flex-col">
      {!isOnline && (
        <div className="w-full p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-sm">
          Offline (read-only). Enable internet to import/export or log new disasters.
        </div>
      )}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Disaster Registry</h1>
          <p className="text-muted-foreground mt-1">Official records of disaster events and impact data.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={async () => {
              const res = await exportDisastersCsv();
              const csv = res.data;
              if (!csv) return;
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "disasters.csv";
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
            }}
            disabled={!isOnline || exportingDisasters}
          >
            Export CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsImportCsvOpen(true)}
            disabled={!isOnline || exportingDisasters}
          >
            Import CSV
          </Button>
          <Button
            onClick={() => setIsModalOpen(true)}
            className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20"
            disabled={!isOnline}
          >
            <Plus className="h-4 w-4" /> Log Disaster
          </Button>
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden border-border/50">
        <div className="p-4 border-b border-border/50 bg-secondary/20 flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search records..." 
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
                <th className="px-6 py-4 font-medium">Event Type</th>
                <th className="px-6 py-4 font-medium">Severity</th>
                <th className="px-6 py-4 font-medium">Impact (People)</th>
                <th className="px-6 py-4 font-medium">Reported Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {showLoading ? (
                <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">Loading registry...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No records found.</td></tr>
              ) : (
                filtered.map(item => (
                  <tr key={item.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-foreground flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-indigo-400" />
                        {item.type}
                      </div>
                      <div className="text-muted-foreground flex items-center gap-1 mt-1 text-xs">
                        <MapPin className="h-3 w-3" /> {item.location}
                      </div>
                    </td>
                    <td className="px-6 py-4"><Badge variant={item.severity}>{item.severity}</Badge></td>
                    <td className="px-6 py-4 font-medium text-foreground">{item.affected.toLocaleString()}</td>
                    <td className="px-6 py-4 text-muted-foreground flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      {format(new Date(item.reportedAt), "MMM d, yyyy")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal isOpen={isImportCsvOpen} onClose={() => setIsImportCsvOpen(false)} title="Import Disasters CSV">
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
              onClick={() => importDisastersCsvMutation.mutate({ data: { csv: importCsvText } })}
              disabled={!isOnline || !importCsvText.trim() || importDisastersCsvMutation.isPending}
              isLoading={importDisastersCsvMutation.isPending}
            >
              Import
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Log Disaster Event">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Disaster Type *</Label>
              <Input name="type" placeholder="e.g. Landslide" required />
            </div>
            <div className="space-y-2">
              <Label>Location *</Label>
              <Input name="location" placeholder="e.g. Sindhupalchok" required />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Severity Classification *</Label>
              <select name="severity" className="flex h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <option value="High">High</option>
                <option value="Critical">Critical</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Total People Affected *</Label>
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
            <Label>Detailed Description</Label>
            <textarea 
              name="description" 
              className="flex min-h-[100px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              placeholder="Provide official assessment details..."
            />
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
              disabled={!isOnline}
              isLoading={createMutation.isPending}
            >
              Save Record
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
