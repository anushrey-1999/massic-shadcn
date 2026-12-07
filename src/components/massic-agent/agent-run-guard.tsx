"use client";
import { useEffect } from "react";
import { useAuthStore } from "@/store/auth-store";
import { useSessionStore } from "@/store/session-store";
import { abortAllAgentRuns, hasRunningAgentTurn } from "./agent-run-store";

/** App-wide owner of agent run lifetime: warns before a full page unload and ends runs with the session. */
export function AgentRunGuard() {
  useEffect(() => {
    // A full page unload closes the SSE connection, which ends the turn on the server.
    // Read the store at unload time so a sign-out redirect right after aborting is not prompted.
    const warn = (event: BeforeUnloadEvent) => {
      if (!hasRunningAgentTurn()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    const stopAuth = useAuthStore.subscribe((state, previous) => {
      if (previous.isAuthenticated && !state.isAuthenticated)
        abortAllAgentRuns();
    });
    const stopSession = useSessionStore.subscribe((state, previous) => {
      if (!previous.showSessionExpiredDialog && state.showSessionExpiredDialog)
        abortAllAgentRuns();
    });
    return () => {
      window.removeEventListener("beforeunload", warn);
      stopAuth();
      stopSession();
    };
  }, []);
  return null;
}
