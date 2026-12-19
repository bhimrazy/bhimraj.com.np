import { z } from "zod";

export const repoSchema = z.object({
  stargazers_count: z.number().int().nonnegative(),
});

export const searchSchema = z.object({
  items: z.array(repoSchema),
});

export const prCountSchema = z.object({
  total_count: z.number().int().nonnegative(),
});

export const ecosystemRepoSchema = z.object({
  stargazers_count: z.number().int().nonnegative(),
  forks_count: z.number().int().nonnegative(),
  description: z.string().nullable(),
});

export const contributorEntrySchema = z.object({
  author: z.object({ login: z.string() }).nullable(),
  total: z.number().int().nonnegative().optional(),
  weeks: z.array(
    z.object({
      w: z.number().int().nonnegative(),
      c: z.number().int().nonnegative(),
    }),
  ),
});

export const featuredRepoSchema = z.object({
  stargazers_count: z.number().int().nonnegative(),
  forks_count: z.number().int().nonnegative(),
  description: z.string().nullable(),
  language: z.string().nullable(),
  html_url: z.string(),
});

export const starHistorySchema = z.array(
  z.object({
    week: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
    days: z.array(z.number().int().nonnegative()).length(7),
  }),
);
