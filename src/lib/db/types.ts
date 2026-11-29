import type * as schema from "./schema"
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core"

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>
