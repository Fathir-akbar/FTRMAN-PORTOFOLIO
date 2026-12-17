import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | null = null;

export function getSql(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diatur");
  if (!client) client = neon(url);
  return client;
}

let schemaReady: Promise<void> | null = null;

export function ensureGallerySchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS gallery_projects (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          tag TEXT NOT NULL,
          image TEXT NOT NULL,
          link TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
    })().catch((error) => {
      // Jangan kunci promise gagal selamanya — coba lagi di request berikutnya.
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

let ratingSchemaReady: Promise<void> | null = null;

export function ensureRatingSchema(): Promise<void> {
  if (!ratingSchemaReady) {
    ratingSchemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS ratings (
          id SERIAL PRIMARY KEY,
          stars INTEGER NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
    })().catch((error) => {
      ratingSchemaReady = null;
      throw error;
    });
  }
  return ratingSchemaReady;
}
