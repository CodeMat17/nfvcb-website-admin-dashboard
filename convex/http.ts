import { httpRouter } from "convex/server";
import { authComponent, createAuth } from "./auth";

const http = httpRouter();

// Better Auth's endpoints (sign-in, sign-out, two-factor, …) under /api/auth.
authComponent.registerRoutes(http, createAuth);

export default http;
