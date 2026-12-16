// src/hooks/useRecordWellnessAction.ts
//
// What screens call when the user finishes something that should move their
// wellness score. Wraps scoreEngine and keeps the app store + analytics in sync.

import { useCallback } from 'react';
import { useAppStore } from '../store';
import { scoreEngine, type ScoreAward, type WellnessAction } from '../services/scoreEngine';
import { contentsquareService } from '../services/contentsquareService';
import { FITNESS_MODULES } from '../data/fitnessData';
import { secondaryCategoriesForModule } from '../utils/recommendedModules';

export function useRecordWellnessAction() {
  const record = useCallback(async (action: WellnessAction): Promise<ScoreAward | null> => {
    const { user, setWellnessScore, addTodaysScoreAction } = useAppStore.getState();
    if (!user?.uid) return null;

    const award = await scoreEngine.recordWellnessAction(user.uid, action);

    if (award.status === 'awarded' || award.status === 'capped' || award.status === 'already') {
      addTodaysScoreAction(award.actionKey);
    }
    const totalPoints = award.points + award.extra.reduce((sum, e) => sum + e.points, 0);
    if (award.score && totalPoints > 0) {
      setWellnessScore(award.score);
    }

    if (action.source === 'module') {
      contentsquareService.trackScoreEvent('module_completed', {
        module_id: action.sourceId,
        category: action.category,
        points: totalPoints,
        status: award.status,
      });
    }
    if (totalPoints > 0 && award.score) {
      contentsquareService.trackScoreEvent('score_changed', {
        source: action.source,
        source_id: action.sourceId,
        category: action.category,
        delta: totalPoints,
        overall: award.score.overall,
      });
    }
    return award;
  }, []);

  /** Convenience for Fitness Hub modules: looks up the module's wellness category. */
  const recordModule = useCallback(
    (moduleId: string): Promise<ScoreAward | null> => {
      const module = FITNESS_MODULES.find((m) => m.id === moduleId);
      if (!module?.wellnessCategory) return Promise.resolve(null);
      return record({
        source: 'module',
        sourceId: module.id,
        category: module.wellnessCategory,
        alsoCategories: secondaryCategoriesForModule(module.id, module.wellnessCategory),
      });
    },
    [record],
  );

  return { record, recordModule };
}
