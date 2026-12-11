export type * from "./types.js";
export type { ProvenanceEntry } from "./engine.js";
export { decidingCriteria } from "./disjunction.js";
export { evaluate, deriveBands, thresholdsForField, routeProvenance, resultProvenance, routeStatements, routeReadings, statementSources, noticeSources, carveOutFor, bindsReader, closedBy, isClosed, provenancedValuesOf, datasetMeta, formatEUR, formatEURPer, notices, matchOptions, foldForSearch, isRouteAlive, isScored, informativeFields, reckonAskingRoutes, referencedFields, forEachCriterion, thresholdsUnder, unlocks, fieldOptions, optionEquivalenceClasses, contradictionsIn, situationsAsked, itemRows, itemFields } from "./engine.js";
export { findJobOfferAnswer, routesAJobOfferFrees } from "./job-offer-frees.js";
export { deriveQuestions, remainingQuestions } from "./questions.js";
export {
  reasonFor, criterionPhrase, subjectOf, learnLinkOf, shortLabelOf, periodOf, answerLabel, unlockTitleOf,
  declaredPlace, optionMeans, unlockProfile, unlockMeansOf, gapCriterionOf, isLocalization, isPlacedElsewhere, isStepGated, liveUnknowns, mootWith, joinOr, joinAnd,
} from "./verdict.js";
export type { Reason, ReasonRow } from "./verdict.js";
export { quotedSpans, hasUnbalancedQuotationMark, quotedWithoutProvenance, renderableTexts, offenceMessage, proseProvenance } from "./prose.js";
export type { ProseProvenance, QuotationOffence, RenderableKind, RenderableText } from "./prose.js";
export { quoteLanguage, sourceUrls, unmappedSources, QUOTE_LANGUAGES, LANGUAGE_NAMES } from "./lang.js";
export { QUOTED_NOT_SCORED, CITIZENSHIP_FIELD, DESTINATION_FIELD, SITUATION_FIELD } from "./types.js";
export { hostKindOf, AUTHORITY_HOSTS, CONSOLIDATED_TEXT_HOSTS } from "./hosts.js";
export { fillRouteSlots } from "./route-slots.js";
export { SCREEN_PLACE_PHRASES, screenPlacePhrasesIn, textsCheckedForScreenPlace } from "./screen-place.js";
export type { CheckedText } from "./screen-place.js";
export type { HostKind } from "./hosts.js";
export { scopeWords, scopeLine, statedNotAsked, askedByCriterion, countedWords, NUMBER_WORDS, SCOPE_VALUES } from "./scope.js";
export type { ScopeReader, UnaskedCount } from "./scope.js";
export { routesInProse, excludedLimbs, twinDisagreesWithProse, limbIdsOf, scopeDisagreesWithExclusions } from "./exclusions.js";
export { countryClasses, countryOptions, classOfCountry, countryAdjective, phraseOf, phraseAtStartOf, possessiveOf, possessiveAtStartOf, countryVocabulary } from "./countries.js";
export type { CountryClass, CountryVocabulary, Territory } from "./countries.js";
export { findTerritory, territoryPhraseOf, territoryPhraseAtStartOf } from "./territories.js";
export type { FoundTerritory } from "./territories.js";
// What the watch left behind, and what a page owes a reader because of it —
// never the watch itself, which fetches and hashes and belongs to Node. The
// walk from a source to the values it backs stays inside the package: the site
// asks what went unread, not how that is worked out (s11).
export { unreadClause, unreadSentence, unreadSources } from "./watch/state.js";
export type { UnreadClause, UnreadSource, WatchState } from "./watch/state.js";
