import { z } from "zod";

// The CSP has no 'unsafe-eval'. zod probes for it with `new Function` before
// compiling object parsers; the probe fails safely but is still reported as
// a CSP violation on every page, so skip it and parse without JIT.
z.config({ jitless: true });
