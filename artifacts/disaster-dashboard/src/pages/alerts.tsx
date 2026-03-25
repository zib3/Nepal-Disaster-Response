import { useState } from "react";
import { useListAlerts, useCreateAlert } from "@workspace/api-client-react";
import { getAuthHeaders } from "@/lib/utils";
import { Card, Badge, Button, Modal, Input, Label } from "@/components/ui-elements";
import { Plus, Search, AlertCircle, MapPin, Calendar } from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

export default function Alerts() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useListAlerts({ request: getAuthHeaders() });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  
  const alerts = data?.data || [];
  const filteredAlerts = alerts.filter(a => 
    a.type.toLowerCase().includes(search.toLowerCase()) || 
    a.location.toLowerCase().includes(search.toLowerCase())
  );

  const createMutation = useCreateAlert({
    request: getAuthHeaders(),
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
        setIsModalOpen(false);
      }
    }
  });

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    createMutation.mutate({
      data: {
        type: fd.get("type") as string,
        location: fd.get("location") as string,
        affected: parseInt(fd.get("affected") as string, 10) || 0,
        severity: fd.get("severity") as any,
        status: fd.get("status") as any,
        message: fd.get("message") as string,
      }
    });
  };

  return (
    <div className="space-y-6 pb-8 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Active Alerts</h1>
          <p className="text-muted-foreground mt-1">Manage and monitor ongoing emergency alerts.</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Issue New Alert
        </Button>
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
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isLoading ? (
                <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">Loading alerts...</td></tr>
              ) : filteredAlerts.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No alerts found.</td></tr>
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
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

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
            <Button type="submit" isLoading={createMutation.isPending}>Issue Alert</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
