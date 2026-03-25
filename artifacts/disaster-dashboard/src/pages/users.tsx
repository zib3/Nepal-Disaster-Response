import { useState } from "react";
import { useListUsers } from "@workspace/api-client-react";
import { getAuthHeaders } from "@/lib/utils";
import { Card, Badge, Input } from "@/components/ui-elements";
import { Search, User, Shield, Briefcase } from "lucide-react";
import { format } from "date-fns";

export default function Users() {
  const { data, isLoading } = useListUsers({ request: getAuthHeaders() });
  const [search, setSearch] = useState("");
  
  const users = data?.data || [];
  const filtered = users.filter(u => 
    u.name.toLowerCase().includes(search.toLowerCase()) || 
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    (u.organization && u.organization.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6 pb-8 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Personnel Directory</h1>
          <p className="text-muted-foreground mt-1">Authorized disaster response coordinators and field staff.</p>
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden border-border/50">
        <div className="p-4 border-b border-border/50 bg-secondary/20 flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search personnel by name, email or org..." 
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
                <th className="px-6 py-4 font-medium">Personnel</th>
                <th className="px-6 py-4 font-medium">Role</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isLoading ? (
                <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">Loading directory...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No personnel found.</td></tr>
              ) : (
                filtered.map(user => (
                  <tr key={user.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold">
                          {user.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-medium text-foreground">{user.name}</div>
                          <div className="text-xs text-muted-foreground">{user.email}</div>
                          {user.organization && (
                            <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                              <Briefcase className="h-3 w-3" /> {user.organization}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 capitalize font-medium">
                        {user.role === 'admin' ? <Shield className="h-4 w-4 text-primary" /> : <User className="h-4 w-4 text-muted-foreground" />}
                        <span className={user.role === 'admin' ? 'text-primary' : 'text-foreground'}>{user.role}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={user.isActive ? "Resolved" : "Active"}>
                        {user.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {format(new Date(user.createdAt), "MMM d, yyyy")}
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
