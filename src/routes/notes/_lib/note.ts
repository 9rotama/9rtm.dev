export type Note = {
  slug: string;
  href: string;
  title: string;
  thumbnail: { type: "image"; href: string } | { type: "emoji"; emoji: string };
  publishedAt: Date;
  platform: "zenn" | "self";
  tags: string[];
  excerpt?: string;
  /** Only set in dev, where unpublished notes can be previewed. */
  unpublished?: boolean;
};
