import type { FitnessModule } from '../types';
import { HEALTH_EDUCATION_RICH, type RichHealthEducation } from './healthEducationRichContent';
import { HEALTH_EDUCATION_RICH_EXTENDED } from './healthEducationRichContentExtended';
import { HEALTH_EDUCATION_SYMPTOMS } from './healthEducationSymptomContent';
import { buildEnhancedPlainRich } from './healthEducationPlainEnhancer';
import { getDeepHealthEducation } from './healthTopicDeepContent';
import { HEALTH_TOPIC_ALIASES } from './healthTopicContent';

/** Lookup rich education content by route id or resolved alias id. */
export function getRichHealthEducation(
  topicId: string,
  rawTopicId?: string,
  title?: string,
  subtitle?: string,
  module?: FitnessModule,
): RichHealthEducation {
  const keys = [rawTopicId, topicId].filter(Boolean) as string[];
  for (const key of keys) {
    const rich = HEALTH_EDUCATION_SYMPTOMS[key] ?? HEALTH_EDUCATION_RICH[key] ?? HEALTH_EDUCATION_RICH_EXTENDED[key];
    if (rich) return withDeepSections(rich, keys);
  }
  return buildEnhancedPlainRich(topicId, rawTopicId, title ?? 'Health Topic', subtitle, module);
}

export type { RichHealthEducation } from './healthEducationRichContent';

/**
 * Some core topics (blood pressure, diabetes, back pain…) have a short illustrated guide and a
 * longer in-depth one. Show both: the illustrated sections first, then any in-depth sections
 * that cover something new.
 */
function withDeepSections(rich: RichHealthEducation, keys: string[]): RichHealthEducation {
  if (rich.sections.length >= 3) return rich;
  for (const k of keys) {
    const deep = getDeepHealthEducation(HEALTH_TOPIC_ALIASES[k] ?? k, rich.accentColor, rich.heroIcon)
      ?? getDeepHealthEducation(k, rich.accentColor, rich.heroIcon);
    if (!deep) continue;
    const have = new Set(rich.sections.map((x) => x.title.toLowerCase()));
    const extra = deep.sections.filter((x) => !have.has(x.title.toLowerCase()));
    if (extra.length === 0) return rich;
    return {
      ...rich,
      keyTakeaways: rich.keyTakeaways.length >= 3 ? rich.keyTakeaways : [...rich.keyTakeaways, ...deep.keyTakeaways].slice(0, 5),
      sections: [...rich.sections, ...extra],
      tips: rich.tips ?? deep.tips,
    };
  }
  return rich;
}
