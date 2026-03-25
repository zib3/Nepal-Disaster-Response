import { type Response, type NextFunction } from "express";
import { type AuthRequest } from "./auth";

const DEFAULT_FORBIDDEN = "You do not have permission to perform this action";

export function requireRole(allowedRoles: readonly string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const role = req.userRole;
    if (!role) {
      res.status(401).json({ message: "No role info found on request" });
      return;
    }

    if (!allowedRoles.includes(role)) {
      res.status(403).json({ message: DEFAULT_FORBIDDEN });
      return;
    }

    next();
  };
}

