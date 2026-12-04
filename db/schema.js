import {
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const ideas = sqliteTable(
  "ideas",
  {
    owner: text("owner").notNull(),
    id: text("id").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    stage: text("stage").notNull(),
    sourceType: text("sourceType").notNull(),
    sourceTitle: text("sourceTitle").notNull(),
    sourceUrl: text("sourceUrl").notNull(),
    sourceKey: text("sourceKey"),
    archive: text("archive"),
    createdAt: text("createdAt").notNull(),
    updatedAt: text("updatedAt").notNull(),
    version: integer("version").notNull().default(1),
  },
  (t) => [
    primaryKey({ columns: [t.owner, t.id] }),
    uniqueIndex("source_per_owner").on(t.owner, t.sourceKey),
  ],
);

export const reviews = sqliteTable(
  "reviews",
  {
    owner: text("owner").notNull(),
    id: text("id").notNull(),
    ideaId: text("ideaId").notNull(),
    provider: text("provider").notNull(),
    mode: text("mode").notNull(),
    focus: text("focus").notNull(),
    body: text("body").notNull(),
    createdAt: text("createdAt").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.id] })],
);
