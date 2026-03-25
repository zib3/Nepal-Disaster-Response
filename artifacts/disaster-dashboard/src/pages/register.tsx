import { useState } from "react";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { Link } from "wouter";
import { Button, Input, Label, Card } from "@/components/ui-elements";
import { Activity, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";

export default function Register() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "responder" as "admin" | "responder" | "coordinator" | "viewer",
    organization: "",
    phone: ""
  });
  const [error, setError] = useState("");
  const { login } = useAuth();
  
  const registerMutation = useRegister({
    mutation: {
      onSuccess: (data) => {
        if (data.success) {
          login(data.token);
        }
      },
      onError: (err: any) => {
        setError(err?.response?.data?.message || "Registration failed. Please try again.");
      }
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    registerMutation.mutate({ data: formData });
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-background py-10">
      <div className="absolute inset-0 z-0">
        <img 
          src={`${import.meta.env.BASE_URL}images/auth-bg.png`} 
          alt="Topographic emergency background" 
          className="w-full h-full object-cover opacity-30 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative z-10 w-full max-w-lg p-4"
      >
        <div className="flex flex-col items-center mb-6 text-center">
          <div className="h-14 w-14 bg-primary/20 text-primary rounded-2xl flex items-center justify-center mb-4 border border-primary/30">
            <Activity className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground">Request NDR Access</h1>
        </div>

        <Card className="p-6 sm:p-8 glass-panel border-white/10">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-3 text-destructive text-sm">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <p>{error}</p>
              </div>
            )}
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name *</Label>
                <Input 
                  id="name" 
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="bg-background/50 border-white/10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email Address *</Label>
                <Input 
                  id="email" 
                  type="email" 
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  className="bg-background/50 border-white/10"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="password">Password (Min 6 chars) *</Label>
              <Input 
                id="password" 
                type="password" 
                required
                minLength={6}
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
                className="bg-background/50 border-white/10"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="role">Role *</Label>
                <select 
                  id="role"
                  value={formData.role}
                  onChange={(e) => setFormData({...formData, role: e.target.value as any})}
                  className="flex h-11 w-full rounded-md border border-white/10 bg-background/50 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <option value="responder">Field Responder</option>
                  <option value="coordinator">Coordinator</option>
                  <option value="viewer">Observer</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input 
                  id="phone" 
                  value={formData.phone}
                  onChange={(e) => setFormData({...formData, phone: e.target.value})}
                  className="bg-background/50 border-white/10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="organization">Organization / Agency</Label>
              <Input 
                id="organization" 
                value={formData.organization}
                placeholder="e.g. Red Cross, Local Police"
                onChange={(e) => setFormData({...formData, organization: e.target.value})}
                className="bg-background/50 border-white/10"
              />
            </div>

            <Button 
              type="submit" 
              className="w-full mt-4 h-12 text-md" 
              isLoading={registerMutation.isPending}
            >
              Create Account
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            Already registered?{" "}
            <Link href="/login" className="text-primary hover:text-primary/80 font-medium transition-colors">
              Sign In
            </Link>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
