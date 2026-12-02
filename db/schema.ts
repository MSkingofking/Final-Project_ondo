import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const outfits = sqliteTable("outfits", {
  owner: text("owner").notNull(),
  key: text("outfit_key").notNull(),
  name: text("name").notNull(),
  model: text("model_id").notNull(),
  products: text("product_ids").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [primaryKey({ columns: [table.owner, table.key] })]);

export const favorites = sqliteTable("favorites", {
  owner: text("owner").notNull(),
  product: text("product_id").notNull(),
}, table => [primaryKey({ columns: [table.owner, table.product] })]);

export const rankings = sqliteTable("rankings", {
  day: text("day").primaryKey(),
  votes: text("votes").notNull(),
});
