// ============================================================
// LocalLink — Module Dependency Resolver (lib/modules/resolve.ts)
// Validates hard dependencies, anyOf host requirements,
// and computes auto-add suggestions and disabling blockers.
// ============================================================

import { MODULE_REGISTRY } from './registry';

export interface ResolveResult {
  ok: boolean;
  enabledModules: string[];
  missingDependencies: { moduleId: string; missing: string[] }[];
  missingAnyOf: { moduleId: string; candidates: string[] }[];
  suggestedAdditions: string[];
}

export interface BlockerCheckResult {
  canDisable: boolean;
  blockers: { moduleId: string; moduleName: string }[];
}

/**
 * Validates a list of enabled module IDs against MODULE_REGISTRY rules
 */
export function resolveModules(moduleIds: string[]): ResolveResult {
  const enabledSet = new Set(moduleIds);
  const missingDependencies: { moduleId: string; missing: string[] }[] = [];
  const missingAnyOf: { moduleId: string; candidates: string[] }[] = [];
  const suggestedSet = new Set<string>();

  for (const id of Array.from(enabledSet)) {
    const def = MODULE_REGISTRY[id];
    if (!def) continue;

    // Check hard dependencies
    const missing: string[] = [];
    for (const dep of def.dependsOn) {
      if (!enabledSet.has(dep)) {
        missing.push(dep);
        suggestedSet.add(dep);
      }
    }
    if (missing.length > 0) {
      missingDependencies.push({ moduleId: id, missing });
    }

    // Check anyOf requirements (soft host requirements)
    if (def.anyOf) {
      for (const group of def.anyOf) {
        const hasAny = group.some((g) => enabledSet.has(g));
        if (!hasAny) {
          missingAnyOf.push({ moduleId: id, candidates: group });
        }
      }
    }
  }

  const ok = missingDependencies.length === 0 && missingAnyOf.length === 0;

  return {
    ok,
    enabledModules: Array.from(enabledSet),
    missingDependencies,
    missingAnyOf,
    suggestedAdditions: Array.from(suggestedSet),
  };
}

/**
 * Checks if a module can be safely disabled without breaking other active modules
 */
export function checkDisablingBlockers(
  moduleIdToDisable: string,
  currentlyEnabled: string[]
): BlockerCheckResult {
  const blockers: { moduleId: string; moduleName: string }[] = [];

  for (const id of currentlyEnabled) {
    if (id === moduleIdToDisable) continue;
    const def = MODULE_REGISTRY[id];
    if (!def) continue;

    // If active module has hard dependency on moduleIdToDisable
    if (def.dependsOn.includes(moduleIdToDisable)) {
      blockers.push({ moduleId: id, moduleName: def.name });
    }
  }

  return {
    canDisable: blockers.length === 0,
    blockers,
  };
}
