import { createServerFn } from "@tanstack/react-start";
import { loadMinerStatus } from "./unmineable.server";

export const minerStatusFn = createServerFn({ method: "GET" }).handler(async () => loadMinerStatus());
