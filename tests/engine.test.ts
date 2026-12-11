import { describe, expect, it } from "vitest";
import { datasetMeta, deriveBands, evaluate, formatEURPer, isRouteAlive, routeProvenance, thresholdsUnder } from "../src/engine.js";
import { deriveQuestions, remainingQuestions } from "../src/questions.js";
import type { Criterion, Dataset, Profile } from "../src/types.js";
import { routeOf } from "./route-of.js";
import { readJson } from "./read-json.js";

const dataset = readJson<Dataset>("../data/dataset.json");

// Annual salary bands (all four countries' thresholds, half-open): <33,085.09 /
// 33,085.09–under 39,582 / 39,582–under 41,356.36 / 41,356.36–under 45,630 /
// 45,630–under 45,934.20 / 45,934.20–under 50,700 / 50,700–under 59,373 /
// 59,373 or more
const engineer: Profile = {
  destination: "de", citizenship: "third_country", situation: "offer", qualification: "degree",
  recognition_de: "recognized", occupation_shortage: "yes", experience_5y: "2plus", experience_7y: "3to5",
  salary_eur_year: "band_5",
};

/** Greedy wizard simulation: always answer the first remaining question. */
function runFlow(answers: Profile): { asked: string[]; profile: Profile } {
  const profile: Profile = {};
  const asked: string[] = [];
  for (let i = 0; i < 50; i++) {
    const remaining = remainingQuestions(dataset, profile);
    if (remaining.length === 0) break;
    const q = remaining[0];
    if (answers[q.field] === undefined) throw new Error(`persona has no answer for ${q.field}`);
    asked.push(q.field);
    profile[q.field] = answers[q.field];
  }
  return { asked, profile };
}

describe("band derivation across the four countries' salary thresholds", () => {
  it("derives eight bands whose edges are exactly the thresholds", () => {
    const bands = deriveBands(dataset, "salary_eur_year");
    expect(bands.map((b) => [b.min, b.max])).toEqual([
      [undefined, 33085.09], [33085.09, 39582], [39582, 41356.36], [41356.36, 45630],
      [45630, 45934.2], [45934.2, 50700], [50700, 59373], [59373, undefined],
    ]);
    // Half-open, and the label says so: €50,700 is in the band above, and in
    // no other (B1).
    expect(bands[5].label).toBe("€45,934.20 – under €50,700");
  });

  it("monthly salary bands include thresholds nested inside any-paths (NL ICT)", () => {
    expect(deriveBands(dataset, "salary_eur_month").map((b) => [b.min, b.max])).toEqual([
      [undefined, 1635.9], [1635.9, 1897.35], [1897.35, 3122], [3122, 4357],
      [4357, 4754], [4754, 5942], [5942, undefined],
    ]);
  });

  it("funds field gets its own independent band set", () => {
    expect(deriveBands(dataset, "funds_eur_month").map((b) => [b.min, b.max])).toEqual([
      [undefined, 1091], [1091, undefined],
    ]);
  });
});

describe("evaluate — engineer with a German offer", () => {
  const byId = Object.fromEntries(evaluate(dataset, engineer).map((r) => [r.route.id, r]));

  it("shortage Blue Card, §18b and §19c all met", () => {
    expect(byId["de-blue-card-shortage"].status).toBe("met");
    expect(byId["de-skilled-academic"].status).toBe("met");
    expect(byId["de-experienced-worker"].status).toBe("met");
  });

  it("general Blue Card within reach with the €4,765.80/year gap", () => {
    expect(byId["de-blue-card-general"].status).toBe("near");
    expect(formatEURPer(byId["de-blue-card-general"].gap_max!, "year")).toBe("€4,765.80/year");
  });

  it("situational routes (research, ICT, Chancenkarte) are hold", () => {
    expect(byId["de-researcher"].status).toBe("hold");
    expect(byId["de-ict-card"].status).toBe("hold");
    expect(byId["de-chancenkarte"].status).toBe("hold");
  });
});

describe("scenario step 4 — personas reach a verdict in few questions", () => {
  // The Opportunity Card used to be retired by the offer itself, which cost
  // an offer-holder nothing to answer. § 20a conditions nothing on being
  // offerless (human read 2026-09-07), so the card now stays live until the
  // applicant's own answers decide it: three more questions for P1 and P2
  // (both languages and living costs), measured 2026-09-07. One more for P1
  // and for P2 since #134: the shortage card's IT path keeps it open until the
  // shortage answer (P1) or the IT answer (P2) closes that path, so P1 is asked
  // the seven-year question before the shortage list, and P2 whether the work
  // is IT. Measured 2026-10-21: P1 12, P2 11.
  it("P1 engineer with offer: at most 12 questions (destination included), occupation_it never asked", () => {
    const { asked } = runFlow({ ...engineer, german: "none", english: "none", funds_eur_month: "band_1" });
    expect(asked.length).toBeLessThanOrEqual(12);
    expect(asked).not.toContain("occupation_it");
    // The language answer retires the card, so the points ladder behind it is
    // still never walked.
    expect(asked).not.toContain("age_band");
    expect(asked).not.toContain("partner_ck");
  });

  it("German stays one question, and never opens the points ladder behind it", () => {
    // The guarantee that was lost when this file stopped asserting
    // `not.toContain("german")` (review 2026-09-07). That exact form cannot
    // come back: the Opportunity Card used to be retired by the offer itself,
    // § 20a conditions nothing on being offerless, and the card now stays live
    // until the applicant's own answers decide it — so German IS asked.
    //
    // What must never come back is the ladder. A recognised Fachkraft already
    // satisfies § 20a's first limb, so its points path is never the limb in
    // question and none of its items is worth asking, whatever the German
    // answer. German costs one question, not the five behind it.
    for (const german of ["none", "a1", "a2", "b1", "b2plus"]) {
      const { asked } = runFlow({
        ...engineer, german, english: "none", funds_eur_month: "band_1",
      });
      expect(asked.filter((f) => f === "german"), german).toHaveLength(1);
      for (const item of ["age_band", "partner_ck", "occupation_it"])
        expect(asked, `german=${german} still asked ${item}`).not.toContain(item);
      expect(asked.length, `german=${german}`).toBeLessThanOrEqual(12);
    }
  });

  it("P2 vocational worker with offer: at most 11 questions, shortage list never asked", () => {
    const { asked, profile } = runFlow({
      destination: "de", citizenship: "third_country", situation: "offer", qualification: "vocational",
      recognition_de: "recognized", experience_5y: "2plus", experience_7y: "5plus", salary_eur_year: "band_4",
      occupation_shortage: "no", occupation_it: "no",
      german: "none", english: "none", funds_eur_month: "band_1",
    });
    expect(asked.length).toBeLessThanOrEqual(11);
    // The shortage card's degree path wants it, and without a degree that path is closed.
    expect(asked).not.toContain("occupation_shortage");
    const byId = Object.fromEntries(evaluate(dataset, profile).map((r) => [r.route.id, r]));
    expect(byId["de-skilled-vocational"].status).toBe("met");
    expect(byId["de-experienced-worker"].status).toBe("met");
  });

  it("P3 explorer without offer: only Chancenkarte questions come, salary never asked (A10 measurement)", () => {
    const { asked, profile } = runFlow({
      destination: "de", citizenship: "third_country", situation: "none", qualification: "degree",
      funds_eur_month: "band_1", recognition_de: "not_assessed",
      german: "b1", english: "none", experience_5y: "lt2", experience_7y: "lt3", occupation_shortage: "no",
      age_band: "a30to35", de_stay6m: "no", partner_ck: "no",
    });
    expect(asked).not.toContain("salary_eur_year");
    expect(asked.length).toBeGreaterThanOrEqual(8); // honest: the points ladder is long
    // 14 since s25: the experience question became two (the last five years
    // and the last seven), and the points ladder reads both.
    expect(asked.length).toBeLessThanOrEqual(14);
    const ck = evaluate(dataset, profile).find((r) => r.route.id === "de-chancenkarte")!;
    expect(ck.status).toBe("near");
    expect(ck.gap_points).toBe(2); // B1 (2) + age (2) = 4 of 6
  });
});

describe("pruning at dataset scale", () => {
  it("EU citizen: the citizenship answer ends the questionnaire within a few questions", () => {
    const { asked } = runFlow({
      destination: "de", citizenship: "eu_eea_ch", situation: "offer", qualification: "degree",
      recognition_de: "recognized", experience_5y: "2plus", experience_7y: "3to5",
    });
    expect(asked.length).toBeLessThanOrEqual(5);
    expect(asked).toContain("citizenship");
  });

  it("fully recognised explorer passes Chancenkarte directly — points ladder skipped", () => {
    const profile: Profile = {
      destination: "de", citizenship: "third_country", situation: "none", qualification: "degree",
      german: "a1", funds_eur_month: "band_1", recognition_de: "recognized",
    };
    expect(remainingQuestions(dataset, profile)).toEqual([]);
    const ck = evaluate(dataset, profile).find((r) => r.route.id === "de-chancenkarte")!;
    expect(ck.status).toBe("met");
  });
});

describe("bounded gaps don't end the interview (user-reported: funds under €1,091)", () => {
  it("explorer with low funds still gets the full Chancenkarte interview → within reach", () => {
    const { asked, profile } = runFlow({
      destination: "de", citizenship: "third_country", situation: "none", funds_eur_month: "band_0",
      qualification: "degree", recognition_de: "recognized", german: "a1",
      english: "none", experience_5y: "2plus", experience_7y: "3to5", occupation_shortage: "no",
      age_band: "a30to35", de_stay6m: "no", partner_ck: "no",
    });
    expect(asked).toContain("qualification"); // interview continued past the funds gap
    const ck = evaluate(dataset, profile).find((r) => r.route.id === "de-chancenkarte")!;
    expect(ck.status).toBe("near");
    expect(ck.gap_max).toBe(1091);
  });

  it("a hard fail still ends it: no qualification kills Chancenkarte for real", () => {
    const { profile } = runFlow({
      destination: "de", citizenship: "third_country", situation: "none", funds_eur_month: "band_0",
      qualification: "none",
    });
    const ck = evaluate(dataset, profile).find((r) => r.route.id === "de-chancenkarte")!;
    expect(ck.status).toBe("hold");
  });
});

describe("questions derive from rules", () => {
  it("every dataset field is referenced and becomes a question", () => {
    expect(deriveQuestions(dataset).length).toBe(dataset.fields.length);
  });

  it("scenario step 5: changing a threshold changes the options with no code change", () => {
    const mutated = structuredClone(dataset);
    for (const route of mutated.countries[0].routes)
      for (const c of route.criteria)
        if (c.op === "gte" && c.threshold.amount === 50700) c.threshold.amount = 52000;
    const salary = deriveQuestions(mutated).find((q) => q.field === "salary_eur_year")!;
    expect(salary.options.map((o) => o.label)).toContain("€45,934.20 – under €52,000");
  });
});

describe("learn sources (s3: 'I don't know' → find out officially)", () => {
  it("unknown-capable fields carry an official learn link", () => {
    for (const id of ["recognition_de", "occupation_shortage"]) {
      const def = dataset.fields.find((f) => f.id === id)!;
      expect(def.learn?.url).toMatch(/^https:\/\//);
      expect(def.learn?.label.length).toBeGreaterThan(5);
    }
  });
});

describe("provenance and meta", () => {
  it("every provenanced value carries quote + https source + date", () => {
    for (const country of dataset.countries)
      for (const route of country.routes)
        for (const p of routeProvenance(route)) {
          expect(p.value.quote.length).toBeGreaterThan(4);
          expect(p.value.source_url).toMatch(/^https:\/\//);
          expect(p.value.retrieved_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        }
  });

  it("meta reports the newest retrieved_at across all value kinds", () => {
    expect(datasetMeta(dataset)).toEqual({
      // 0.5.0 since s6: a route carries a required coverage value, which is a
      // breaking change to the public contract. 0.6.0 since s7: a statement may
      // carry the carve-out that names the passports it does not bind, which is
      // an optional field and therefore additive. 0.7.0 since s8: a criterion
      // may exclude answers as well as require them, and a notice may carry a
      // second source, a link and the routes it qualifies — all additive.
      // 0.8.0 since s19: a quoted route may say which situations it would ask
      // about, an optional field on routes nothing is asked about — additive.
      // 0.8.2 since s32: a statement may name the question that asks it
      // (`field`) — additive again. 0.8.3 since #169: an option may be marked
      // an arranged answer (`is_arranged`), optional — additive. 0.8.4 since
      // OytunOnal/permit-rulebook#313: a path may carry its words (`subject`)
      // and a precondition may name its path (`path`), both optional — additive.
      // 0.8.5 since ruling 28 of OytunOnal/permit-rulebook#310: an option may
      // be marked an answer a reader can reach by acting (`is_attainable`),
      // optional — additive. 0.8.6 since OytunOnal/permit-rulebook#408: a
      // statement may name the only passports it binds (`bindsOnly`),
      // optional — additive.
      schema_version: "0.8.6",
      // 2026.12.11: the French ICT floor moved with the minimum wage and the
      // innovative-company sentence was re-read (watch flags of 2026-12-01).
      dataset_version: "2026.12.11",
      // A route statement is a provenanced value like any other, and so is the
      // carve-out beside it, and so is every side of a notice that reports two
      // authorities disagreeing (s8). The freshest are the IT path's four
      // sentences re-read after the watch flags of 2026-12-01 — the French ICT
      // floor and the innovative-company condition, read on 2026-12-11; before
      // them, the IT path's four sentences, read on 2026-10-21 (#134).
      newest_retrieved_at: "2026-12-11",
    });
  });
});

describe("hard_fail — which unknowns still bind (s5b, critique #4)", () => {
  // Walk A: engineer with a German offer whose recognition is still unknown.
  const walkA: Profile = {
    destination: "de", citizenship: "third_country", situation: "offer", qualification: "degree",
    recognition_de: "unknown", occupation_shortage: "yes", experience_5y: "2plus", experience_7y: "3to5",
    salary_eur_year: "band_5",
  };
  const byId = Object.fromEntries(evaluate(dataset, walkA).map((r) => [r.route.id, r]));

  it("a bounded salary gap is not a hard fail — resolving Anabin can still change the verdict", () => {
    expect(byId["de-blue-card-general"].hard_fail).toBe(false);
  });

  it("a qualification mismatch is a hard fail — no unknown can rescue it", () => {
    expect(byId["de-skilled-vocational"].hard_fail).toBe(true);
  });

  it("hard_fail agrees with the aliveness predicate on every route", () => {
    for (const r of evaluate(dataset, walkA))
      expect(r.hard_fail, r.route.id).toBe(!isRouteAlive(dataset, r.route, walkA));
  });
});

describe("money carries its period (s5b, critique #7)", () => {
  it("formats per month, per year, and bare when no period is known", () => {
    expect(formatEURPer(1585, "month")).toBe("€1,585/month");
    expect(formatEURPer(4766, "year")).toBe("€4,766/year");
    expect(formatEURPer(4766)).toBe("€4,766");
  });

  it("every money_band field declares its period", () => {
    for (const id of ["salary_eur_year", "salary_eur_month", "funds_eur_month"]) {
      const def = dataset.fields.find((f) => f.id === id)!;
      expect(def.period, id).toBe(id.endsWith("_year") ? "year" : "month");
    }
  });
});

describe("the thresholds under a criterion", () => {
  const route = routeOf(dataset, "es-blue-card");
  /** The route's choice of paths under a label. Throws where it holds none. */
  function pathsLabelled(label: string): Extract<Criterion, { op: "any" }> {
    const found = route.criteria.find((c) => c.op === "any" && c.label === label);
    if (found?.op !== "any") throw new Error(`precondition: es-blue-card holds a choice of paths "${label}"`);
    return found;
  }

  it("are every threshold on its paths, in order; a threshold is its own; a criterion with none gives none", () => {
    const salary = pathsLabelled("the salary this route asks for");
    const thresholds = thresholdsUnder(salary);
    expect(thresholds.map((t) => t.field)).toEqual(["salary_eur_year", "salary_eur_year"]);
    expect(thresholds).toEqual(salary.paths.flatMap((p) => p.criteria.filter((c) => c.op === "gte")));
    expect(thresholdsUnder(thresholds[0])).toEqual([thresholds[0]]);
    expect(thresholdsUnder(pathsLabelled("qualification or experience"))).toEqual([]);
  });
});
