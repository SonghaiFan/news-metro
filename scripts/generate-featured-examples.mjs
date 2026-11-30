import { writeFileSync } from "node:fs";
import { DEMO_EDITION } from "../src/features/demo/services/demoEdition.ts";
import { compileArticleMapPlan } from "../src/server/news-api.mjs";

// Authored examples: no publisher text, scraped images, API calls or AI requests.
const topics = [
  ["minerals", "Critical minerals", "a fictional materials-recovery program"],
  ["chips", "Chip supply", "a fictional shared chip-design workshop"],
  ["housing", "Housing", "a fictional cooperative housing project"],
  ["socialmedia", "Digital communities", "a fictional community discussion service"],
  ["datacentres", "Data centre energy", "a fictional shared computing centre"],
];
const developments = [
  ["Alder council opens a small pilot", "The organisers invite residents to help define its goals and choose a first location."],
  ["Review team identifies a planning delay", "The project needs a clearer timetable before the next stage can begin."],
  ["Local cooperative offers shared equipment", "Members propose pooling equipment so smaller groups can take part."],
  ["Residents request independent oversight", "A neighbourhood meeting asks who will review costs and resolve disagreements."],
  ["Library hosts an open demonstration", "Visitors try a model and write down the changes they would like to see."],
  ["Design review pauses the first rollout", "The review identifies an access problem and asks the team to revise its entrance plan."],
  ["Workshop opens a training session", "Volunteers practise the tasks needed to maintain the proposed service."],
  ["Community group questions upfront costs", "The group asks for a lower-cost option before committing to the pilot."],
  ["Pilot team publishes a revised proposal", "The revision responds to earlier access concerns and sets out a smaller first stage."],
  ["Council schedules a follow-up discussion", "The next meeting will compare the two proposals and record unresolved questions."],
];

for (const [id, title, subject] of topics) {
  const replacements = new Map(DEMO_EDITION.articles.map((a, i) => [a.id, `example-${id}-${i + 1}`]));
  const query = `${title} (fictional example)`;
  const articles = DEMO_EDITION.articles.map((a, i) => {
    const [headline, detail] = developments[i];
    const text = `Fictional example, not a news report. This authored passage describes ${subject}. ${detail}`;
    return {
      id: replacements.get(a.id), title: `${title}: ${headline}`, publisher: "Fictional Example Desk",
      timestamp: a.timestamp, semanticY: a.semanticY, content_status: "ok", content_md: text, text,
      embeddingText: `${headline}. ${text}`,
    };
  });
  const replace = value => {
    if (Array.isArray(value)) return value.map(replace);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replace(v)]));
    if (typeof value === "string") return replacements.get(value) ?? value.replaceAll(DEMO_EDITION.query, query);
    return value;
  };
  const presets = [];
  for (const [index, original] of DEMO_EDITION.presets.entries()) {
    const plan = replace(structuredClone(original.plan));
    plan.title = index === 0 ? `${title}: opportunities and constraints` : `${title}: timeline`;
    plan.summary = "Illustrative layout of authored fictional events; no empirical findings are claimed.";
    plan.frames.forEach(frame => { frame.title = frame.key === "timeline" ? "All example events" : frame.title; });
    const document = await compileArticleMapPlan({ articles, plan });
    presets.push({
      key: `example-${id}-${index}`, name: index === 0 ? "Opportunities and constraints" : "Timeline",
      summary: plan.summary, question: `How does this fictional ${title.toLowerCase()} example develop?`, keywords: query,
      plan, document,
    });
  }
  const edition = { query, windowDays: 30, maxArticles: articles.length, fullTextOnly: true, window: DEMO_EDITION.window, articles, presets };
  writeFileSync(new URL(`../public/featured/${id}.json`, import.meta.url), JSON.stringify(edition) + "\n");
  console.log(`${id}: ${articles.length} authored articles, ${presets.length} compiled maps`);
}
