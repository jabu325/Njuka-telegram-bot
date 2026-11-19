import { createFileRoute } from "@tanstack/react-router";
import { NjukaApp } from "@/components/njuka-app";

export const Route = createFileRoute("/")({ component: NjukaApp });
