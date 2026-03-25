import { useMemo, useState } from "react";
import { useListAuditLogs, type AuditLog } from "@workspace/api-client-react";
import { getAuthHeaders } from "@/lib/utils";
import { Card, Badge, Button, Input, Label } from "@/components/ui-elements";
import { Search, Shield, RefreshCcw } from "lucide-react";

export default function AuditLogs() {
  const [eventType, setEventType] = useState("");
  const [entityType, setEntityType] = useState("");
  const [entityId, setEntityId] = useState("");

  const params = useMemo(() => {
    const entityIdNum = entityId ? Number(entityId) : undefined;
    return {
      eventType: eventType.trim() ? eventType.trim() : undefined,
      entityType: entityType.trim() ? entityType.trim() : undefined,
      entityId: entityIdNum && Number.isFinite(entityIdNum) ? entityIdNum : undefined,
    };
  }, [eventType, entityType, entityId]);

  const { data, isLoading, error } = useListAuditLogs(params, { request: getAuthHeaders() });
  const logs = data?.data ?? [];

  const prettyMetadata = (m: AuditLog["metadata"]) => {
    try {
      const s = JSON.stringify(m ?? {});
      return s.length > 120 ? `${s.slice(0, 120)}...` : s;
    } catch {
      return "";
    }
  };

  return (
    <div className="space-y-6 pb-8 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Audit Logs</h1>
          <p className="text-muted-foreground mt-1">Admin-readable activity history for demo purposes.</p>
        </div>
      </div>

      <Card className="border-border/50">
        <div className="p-4 border-b border-border/50 bg-secondary/20">
          <div className="flex items-center gap-3 text-muted-foreground">
            <Shield className="h-4 w-4" />
            Filter audit events
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <div className="space-y-2">
              <Label>Event Type</Label>
              <Input value={eventType} onChange={(e) => setEventType(e.target.value)} placeholder="e.g. ALERT_CREATED" />
            </div>
            <div className="space-y-2">
              <Label>Entity Type</Label>
              <Input value={entityType} onChange={(e) => setEntityType(e.target.value)} placeholder="alert | disaster | notification" />
            </div>
            <div className="space-y-2">
              <Label>Entity ID</Label>
              <Input value={entityId} onChange={(e) => setEntityId(e.target.value)} placeholder="e.g. 12" inputMode="numeric" />
            </div>
          </div>

          <div className="pt-4 flex items-center gap-3">
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => {
                setEventType("");
                setEntityType("");
                setEntityId("");
              }}
            >
              <RefreshCcw className="h-4 w-4" />
              Clear filters
            </Button>
          </div>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-secondary/50 sticky top-0 z-10">
              <tr>
                <th className="px-6 py-4 font-medium">Event</th>
                <th className="px-6 py-4 font-medium">Entity</th>
                <th className="px-6 py-4 font-medium">Actor</th>
                <th className="px-6 py-4 font-medium">Metadata</th>
                <th className="px-6 py-4 font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    Loading audit logs...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    Could not load audit logs.
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    No audit logs match your filters.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Search className="h-4 w-4 text-primary" />
                        <span className="font-semibold">{l.eventType}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {l.entityType}
                      {typeof l.entityId === "number" ? ` #${l.entityId}` : ""}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="outline">{typeof l.actorId === "number" ? `#${l.actorId}` : "—"}</Badge>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {prettyMetadata(l.metadata)}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">{new Date(l.createdAt).toLocaleString()}</td>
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

