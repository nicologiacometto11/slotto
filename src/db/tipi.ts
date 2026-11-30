import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

/** Database o transazione. */
export type Db = PgDatabase<PgQueryResultHKT, Record<string, unknown>>;
