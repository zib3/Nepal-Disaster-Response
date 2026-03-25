import { useGetDashboardStats, useGetDisastersByType, useListDisasters, useListRecentAlerts } from "@workspace/api-client-react";
import { getAuthHeaders } from "@/lib/utils";
import { Card, Badge, Input } from "@/components/ui-elements";
import { AlertTriangle, Users, Activity, Clock, ShieldAlert, MapPin } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { format } from "date-fns";
import React, { useMemo, useState } from "react";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";

import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

export default function Dashboard() {
  const { data: statsData, isLoading: loadingStats } = useGetDashboardStats({ request: getAuthHeaders() });
  const { data: chartData, isLoading: loadingChart } = useGetDisastersByType({ request: getAuthHeaders() });
  const { data: recentAlerts, isLoading: loadingAlerts } = useListRecentAlerts({ request: getAuthHeaders() });
  const { data: disastersData, isLoading: loadingDisasters } = useListDisasters({ request: getAuthHeaders() });

  const stats = statsData?.data;
  const chart = chartData?.data || [];
  const alerts = recentAlerts?.data || [];
  const disasters = disastersData?.data || [];

  const chartColors = ['var(--color-chart-1)', 'var(--color-chart-2)', 'var(--color-chart-3)', 'var(--color-chart-4)', 'var(--color-chart-5)'];

  const [markerScope, setMarkerScope] = useState<"all" | "alerts" | "disasters">("all");
  const [severityFilter, setSeverityFilter] = useState<string>("Any");
  const [typeQuery, setTypeQuery] = useState<string>("");

  const markers = useMemo(() => {
    const t = typeQuery.trim().toLowerCase();
    const severityOk = (s: string) => severityFilter === "Any" || s === severityFilter;

    const alertMarkers = (alerts ?? [])
      .filter((a) => a.lat != null && a.lng != null)
      .filter((a) => markerScope === "all" || markerScope === "alerts")
      .filter((a) => severityOk(a.severity))
      .filter((a) => (t ? a.type.toLowerCase().includes(t) : true))
      .map((a) => ({
        kind: "alert" as const,
        id: a.id,
        type: a.type,
        severity: a.severity,
        status: a.status,
        location: a.location,
        lat: a.lat as number,
        lng: a.lng as number,
        time: a.time,
      }));

    const disasterMarkers = (disasters ?? [])
      .filter((d) => d.lat != null && d.lng != null)
      .filter((d) => markerScope === "all" || markerScope === "disasters")
      .filter((d) => severityOk(d.severity))
      .filter((d) => (t ? d.type.toLowerCase().includes(t) : true))
      .map((d) => ({
        kind: "disaster" as const,
        id: d.id,
        type: d.type,
        severity: d.severity,
        status: null as string | null,
        location: d.location,
        lat: d.lat as number,
        lng: d.lng as number,
        time: d.reportedAt ? new Date(d.reportedAt as any).toISOString() : "",
      }));

    return [...alertMarkers, ...disasterMarkers];
  }, [alerts, disasters, markerScope, severityFilter, typeQuery]);

  const mapCenter = useMemo((): [number, number] => {
    if (markers.length === 0) return [27.7172, 85.324];
    const avgLat = markers.reduce((acc, m) => acc + m.lat, 0) / markers.length;
    const avgLng = markers.reduce((acc, m) => acc + m.lng, 0) / markers.length;
    return [avgLat, avgLng];
  }, [markers]);

  if (loadingStats || loadingChart || loadingAlerts || loadingDisasters) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <Activity className="h-8 w-8 text-primary animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-8">
      <div>
        <h1 className="text-3xl font-display font-bold">Command Center</h1>
        <p className="text-muted-foreground mt-1">Real-time overview of ongoing disaster responses in Nepal.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: "Active Disasters", stat: stats?.activeDisasters, icon: ShieldAlert, color: "text-red-500", bg: "bg-red-500/10" },
          { title: "People Affected", stat: stats?.peopleAffected, icon: Users, color: "text-orange-500", bg: "bg-orange-500/10" },
          { title: "Response Teams", stat: stats?.responseTeams, icon: Activity, color: "text-cyan-500", bg: "bg-cyan-500/10" },
          { title: "Avg Response Time", stat: stats?.avgResponseTime, icon: Clock, color: "text-green-500", bg: "bg-green-500/10" },
        ].map((item, i) => (
          <Card key={i} className="p-6 hover:border-primary/50 transition-colors">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{item.title}</p>
                <h3 className="text-3xl font-display font-bold mt-2">{item.stat?.value || "0"}</h3>
              </div>
              <div className={`p-3 rounded-xl ${item.bg} ${item.color}`}>
                <item.icon className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-sm">
              <span className={item.stat?.change.startsWith('+') ? 'text-red-400' : 'text-green-400'}>
                {item.stat?.change}
              </span>
              <span className="text-muted-foreground">{item.stat?.description}</span>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Chart Section */}
        <Card className="p-6 lg:col-span-2 flex flex-col">
          <div className="mb-6">
            <h3 className="text-lg font-display font-semibold">Disasters by Type</h3>
            <p className="text-sm text-muted-foreground">Distribution of recorded incidents</p>
          </div>
          <div className="flex-1 min-h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="type" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  cursor={{fill: 'rgba(255,255,255,0.05)'}}
                  contentStyle={{ backgroundColor: 'hsl(222 47% 11%)', borderColor: 'hsl(217 32% 17%)', borderRadius: '8px' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {chart.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Recent Alerts */}
        <Card className="p-6 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-display font-semibold">Recent Alerts</h3>
              <p className="text-sm text-muted-foreground">Latest critical updates</p>
            </div>
            <div className="h-8 w-8 rounded-full bg-red-500/10 flex items-center justify-center text-red-500">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto pr-2 space-y-4">
            {alerts.length === 0 ? (
              <div className="text-center text-muted-foreground py-10 text-sm">No recent alerts</div>
            ) : (
              alerts.map((alert) => (
                <div key={alert.id} className="p-4 rounded-lg bg-secondary/30 border border-border/50 hover:bg-secondary/50 transition-colors">
                  <div className="flex justify-between items-start mb-2">
                    <Badge variant={alert.severity}>{alert.severity}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {alert.time}
                    </span>
                  </div>
                  <h4 className="font-semibold text-sm mb-1">{alert.type}</h4>
                  <p className="text-xs text-muted-foreground truncate">{alert.location}</p>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Map */}
        <Card className="p-6 flex flex-col lg:col-span-3 w-full">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-display font-semibold">Incident Map</h3>
              <p className="text-sm text-muted-foreground">Markers from alerts and disasters (lat/lng).</p>
            </div>
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <MapPin className="h-4 w-4" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Scope</label>
              <select
                className="flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                value={markerScope}
                onChange={(e) => setMarkerScope(e.target.value as any)}
              >
                <option value="all">All</option>
                <option value="alerts">Alerts</option>
                <option value="disasters">Disasters</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Severity</label>
              <select
                className="flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
              >
                <option value="Any">Any</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Type</label>
              <Input value={typeQuery} onChange={(e) => setTypeQuery(e.target.value)} placeholder="Search..." />
            </div>
          </div>

          <div className="rounded-lg overflow-hidden border border-border/50 flex-1 min-h-[380px] w-full">
            <MapContainer center={mapCenter} zoom={7} style={{ height: "100%", width: "100%" }}>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
              {markers.map((m) => (
                <Marker key={`${m.kind}-${m.id}`} position={[m.lat, m.lng]}>
                  <Popup>
                    <div className="text-sm">
                      <div className="font-semibold">{m.kind === "alert" ? "Alert" : "Disaster"}: {m.type}</div>
                      <div className="text-muted-foreground">Severity: {m.severity}</div>
                      {m.kind === "alert" && m.status ? (
                        <div className="text-muted-foreground">Status: {m.status}</div>
                      ) : null}
                      <div className="text-muted-foreground">{m.location}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
