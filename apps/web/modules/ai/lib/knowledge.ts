import { knowledgeSeed } from "@/lib/seed";
import { tokenSimilarity, tokenize } from "@/lib/utils";
import type { KnowledgeEntry } from "@/lib/types";

export interface KnowledgeMatch {
  entry: KnowledgeEntry;
  score: number;
}

/**
 * Deterministic keyword-similarity search over the seeded course knowledge.
 * No external model calls — this is the offline tutor of the demo and the
 * "material match" engine behind the question flow.
 */
export function matchKnowledge(query: string, courseId: string): KnowledgeMatch | null {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return null;

  let best: KnowledgeMatch | null = null;
  for (const entry of knowledgeSeed) {
    const normQuery = query.toLowerCase();
    let keywordHits = 0;
    for (const kw of entry.keywords) {
      if (normQuery.includes(kw.toLowerCase())) keywordHits++;
      else {
        // partial token agreement
        const kWords = tokenize(kw);
        if (kWords.length && kWords.every((w) => qTokens.includes(w))) keywordHits += 0.5;
      }
    }
    // similarity between query and the answer body as a secondary signal
    const sim = tokenSimilarity(query, `${entry.answer} ${entry.keywords.join(" ")}`);
    const score = keywordHits + sim;
    if (
      score >= 1.5 &&
      (!best || score > best.score) &&
      (entry.courseId === courseId || courseId === "")
    ) {
      best = { entry, score };
    }
  }
  return best;
}
