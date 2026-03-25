import { useState } from "react";
import { useListDisasters, useCreateDisaster } from "@workspace/api-client-react";
import { getAuthHeaders } from "@/lib/utils";
import { Card, Badge, Button, Modal, Input, Label } from "@/components/ui-elements";
import { Plus, Search, ShieldAlert, MapPin, Calendar } from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

export default function Disasters() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useListDisasters({ request: getAuthHeaders() });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  
  const disasters = data?.data || [];
  const filtered = disasters.filter(d => 
    d.type.toLowerCase().includes(search.toLowerCase()) || 
    d.location.toLowerCase().includes(search.toLowerCase())
  );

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
    const fd = new FormData(e.currentTarget);
    createMutation.mutate({
      data: {
        type: fd.get("type") as string,
        location: fd.get("location") as string,
        affected: parseInt(fd.get("affected") as string, 10) || 0,
        severity: fd.get("severity") as any,
        description: fd.get("description") as string,
      }
    });
  };

  return (
    <div className="space-y-6 pb-8 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Disaster Registry</h1>
          <p className="text-muted-foreground mt-1">Official records of disaster events and impact data.</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)} className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20">
          <Plus className="h-4 w-4" /> Log Disaster
        </Button>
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
              {isLoading ? (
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
            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white" isLoading={createMutation.isPending}>Save Record</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
