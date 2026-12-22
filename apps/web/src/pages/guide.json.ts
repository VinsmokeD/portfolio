import { localAnswers, profile } from "@allabadi/content";
import type { APIRoute } from "astro";

/** The guide's ready-made answers, fetched only when someone opens it. */
export const GET: APIRoute = () =>
  Response.json({
    answers: localAnswers(),
    unsure: `I only know what is on this page. Email him and ask: ${profile.email}`,
  });
