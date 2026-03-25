import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { socketService } from "@/services/socketService";
import { useAuth } from "@/lib/auth";

export function useSocket() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const connectedRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (connectedRef.current) return;

    connectedRef.current = true;
    socketService.connect();

    const handleNewAlert = (data: unknown) => {
      console.log("[Socket] new-alert received:", data);
      queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/alerts/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats/dashboard"] });
    };

    const handleNewDisaster = (data: unknown) => {
      console.log("[Socket] new-disaster received:", data);
      queryClient.invalidateQueries({ queryKey: ["/api/disasters"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats/disasters-by-type"] });
    };

    socketService.on("new-alert", handleNewAlert);
    socketService.on("new-disaster", handleNewDisaster);

    return () => {
      socketService.off("new-alert", handleNewAlert);
      socketService.off("new-disaster", handleNewDisaster);
      connectedRef.current = false;
    };
  }, [isAuthenticated, queryClient]);
}

export function useSocketStatus() {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = socketService.getSocket();

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    if (socket) {
      setConnected(socket.connected);
      socket.on("connect", onConnect);
      socket.on("disconnect", onDisconnect);
    }

    return () => {
      socket?.off("connect", onConnect);
      socket?.off("disconnect", onDisconnect);
    };
  }, []);

  return connected;
}
