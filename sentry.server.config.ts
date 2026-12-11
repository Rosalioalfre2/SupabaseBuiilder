import * as Sentry from "@sentry/nextjs";
import { opcionesSentry } from "./src/lib/sentry";

Sentry.init(opcionesSentry(process.env.SENTRY_DSN));
