const ApiError = require('../utils/ApiError');
const analysisRepository = require('../repositories/analysis.repository');
const multicriteria = require('../domain/analytics/multicriteria');
const analyticsJobsRepository = require('../repositories/analyticsJobs.repository');
const operationalEvents = require('./operationalEvents.service');
const commandExecution = require('./commandExecution.service');

const DEFAULT_WEIGHTS = {
  population_potential: 0.25,
  accessibility: 0.2,
  competition_intensity: 0.15,
  cannibalization: 0.15,
  territorial_risk: 0.25,
};

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function normalizeWeights(inputWeights) {
  const merged = { ...DEFAULT_WEIGHTS, ...(inputWeights || {}) };
  const values = Object.values(merged);
  const invalid = values.some((value) => typeof value !== 'number' || Number.isNaN(value) || value < 0);
  if (invalid) {
    throw new ApiError(400, 'criteria_weights debe contener números positivos.');
  }
  const sum = values.reduce((acc, value) => acc + value, 0);
  if (sum <= 0) {
    throw new ApiError(400, 'La suma de los pesos debe ser mayor que 0.');
  }
  return Object.fromEntries(Object.entries(merged).map(([key, value]) => [key, value / sum]));
}

function buildDimensionScores(metrics) {
  const valueOf = (value) => value == null || !Number.isFinite(Number(value)) ? null : Number(value);
  const scores = {};
  const population = valueOf(metrics.population_total_zone);
  const poiCount = valueOf(metrics.poi_count_1200m);
  const competitorDistance = valueOf(metrics.competitor_distance_m);
  const ownStoreDistance = valueOf(metrics.own_store_distance_m);

  if (population != null) scores.population_potential = Number(clamp((population / 50000) * 100).toFixed(2));
  if (poiCount != null) scores.accessibility = Number(clamp(poiCount * 6.5).toFixed(2));
  if (competitorDistance != null) scores.competition_intensity = Number(clamp((competitorDistance / 3500) * 100).toFixed(2));
  if (ownStoreDistance != null) scores.cannibalization = Number(clamp((ownStoreDistance / 3000) * 100).toFixed(2));

  const riskValues = [metrics.flood_risk, metrics.landslide_risk, metrics.crime_risk, metrics.climate_exposure]
    .map(valueOf)
    .filter((value) => value != null);
  if (riskValues.length) {
    const riskAverage = riskValues.reduce((acc, value) => acc + value, 0) / riskValues.length;
    scores.territorial_risk = Number(clamp((1 - riskAverage) * 100).toFixed(2));
  }

  return scores;
}

function buildExplanation(metrics, scores, weights) {
  return [
    {
      criterion: 'population_potential',
      method_type: 'heuristic',
      variable: 'population_total_zone',
      observed_value: Number(metrics.population_total_zone) || 0,
      weight: weights.population_potential,
      score: scores.population_potential,
      contribution: Number((scores.population_potential * weights.population_potential).toFixed(2)),
      source: 'territorial_zones / demographic_indicators',
      confidence: null,
      data_status: 'available',
      notes: 'Población disponible en la zona donde cae la ubicación candidata.',
    },
    {
      criterion: 'accessibility',
      method_type: 'heuristic',
      variable: 'poi_count_1200m',
      observed_value: Number(metrics.poi_count_1200m) || 0,
      weight: weights.accessibility,
      score: scores.accessibility,
      contribution: Number((scores.accessibility * weights.accessibility).toFixed(2)),
      source: 'points_of_interest',
      confidence: null,
      data_status: 'available',
      notes: 'Conteo de equipamientos y generadores de demanda en radio geométrico de 1200m.',
    },
    {
      criterion: 'competition_intensity',
      method_type: 'heuristic',
      variable: 'competitor_distance_m',
      observed_value: Number(metrics.competitor_distance_m) || null,
      weight: weights.competition_intensity,
      score: scores.competition_intensity,
      contribution: Number((scores.competition_intensity * weights.competition_intensity).toFixed(2)),
      source: 'competitors',
      confidence: null,
      data_status: 'available',
      notes: 'Mayor distancia al competidor cercano aumenta oportunidad.',
    },
    {
      criterion: 'cannibalization',
      method_type: 'heuristic',
      variable: 'own_store_distance_m',
      observed_value: Number(metrics.own_store_distance_m) || null,
      weight: weights.cannibalization,
      score: scores.cannibalization,
      contribution: Number((scores.cannibalization * weights.cannibalization).toFixed(2)),
      source: 'business_locations + locations',
      confidence: null,
      data_status: 'available',
      notes: 'Mayor distancia a tienda propia reduce canibalización.',
    },
    {
      criterion: 'territorial_risk',
      method_type: 'heuristic',
      variable: 'flood/landslide/crime/climate',
      observed_value: {
        flood_risk: Number(metrics.flood_risk) || null,
        landslide_risk: Number(metrics.landslide_risk) || null,
        crime_risk: Number(metrics.crime_risk) || null,
        climate_exposure: Number(metrics.climate_exposure) || null,
      },
      weight: weights.territorial_risk,
      score: scores.territorial_risk,
      contribution: Number((scores.territorial_risk * weights.territorial_risk).toFixed(2)),
      source: 'risk_assessments',
      confidence: null,
      data_status: 'available',
      notes: 'Se invierte el promedio de riesgos para puntuar seguridad territorial.',
    },
  ];
}

function buildRecommendation(rankedCandidates) {
  const best = rankedCandidates[0];
  if (!best) return 'No fue posible generar recomendación.';
  const second = rankedCandidates[1];
  if (!second) {
    return `La alternativa recomendada es "${best.candidate_name}" con puntaje total ${best.score_total}/100.`;
  }
  const diff = Number((best.score_total - second.score_total).toFixed(2));
  return `La alternativa recomendada es "${best.candidate_name}" con ${best.score_total}/100, superando por ${diff} puntos a "${second.candidate_name}".`;
}

async function resolveCandidatePoint(candidate, fallbackCity, organizationId) {
  if (candidate.location_id) {
    const location = await analysisRepository.findLocationById(candidate.location_id, organizationId);
    if (!location) {
      throw new ApiError(404, `No se encontró location_id ${candidate.location_id} con geometría válida.`);
    }
    return {
      location_id: location.location_id,
      name: candidate.name || location.name,
      city: candidate.city || location.city || fallbackCity || null,
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
    };
  }

  const lat = Number(candidate.lat);
  const lng = Number(candidate.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new ApiError(400, 'Cada candidato debe incluir location_id o coordenadas lat/lng válidas.');
  }

  return analysisRepository.buildCandidateFromCoordinates({
    name: candidate.name || 'Candidato',
    city: candidate.city || fallbackCity || null,
    lat,
    lng,
  });
}

async function scoreCandidates(payload, organizationId, sessionUser) {
  const candidates = Array.isArray(payload.candidates) ? payload.candidates : [];
  if (candidates.length === 0) {
    throw new ApiError(400, 'Debes enviar al menos un candidato.');
  }

  const weights = normalizeWeights(payload.criteria_weights);
  const scoredCandidates = [];

  for (const candidate of candidates) {
    const resolved = await resolveCandidatePoint(candidate, payload.city, organizationId);
    const metrics = await analysisRepository.computeCandidateMetrics({
      organizationId,
      city: resolved.city,
      latitude: resolved.latitude,
      longitude: resolved.longitude,
      ownBrandName: payload.own_brand_name || null,
    });
    const scoreByDimension = buildDimensionScores(metrics);

    scoredCandidates.push({
      candidate_name: resolved.name,
      location_id: resolved.location_id,
      city: resolved.city,
      score_by_dimension: scoreByDimension,
      metrics,
    });
  }

  const missingCriteria = scoredCandidates.map((candidate) => ({
    candidate: candidate.candidate_name,
    criteria: Object.keys(DEFAULT_WEIGHTS).filter((criterion) => candidate.score_by_dimension[criterion] == null),
  })).filter((candidate) => candidate.criteria.length);
  if (missingCriteria.length) {
    const details = missingCriteria.map(({ candidate, criteria }) => `${candidate}: ${criteria.join(', ')}`).join('; ');
    throw new ApiError(422, `Datos insuficientes para comparar. No se generó un ranking. Criterios sin evidencia: ${details}.`);
  }

  for (const candidate of scoredCandidates) {
    candidate.explanation = buildExplanation(candidate.metrics, candidate.score_by_dimension, weights);
  }

  // Real multicriteria ranking (TOPSIS): every dimension in
  // buildDimensionScores() is already constructed so that "higher is
  // better" (competition_intensity and territorial_risk are inverted at
  // the source), so all criteria are benefit-oriented here.
  const startedAt = Date.now();
  const method = payload.ranking_method === 'weighted_sum' ? 'weighted_sum' : 'topsis';
  const rankFn = method === 'weighted_sum' ? multicriteria.weightedSum : multicriteria.topsis;
  const alternatives = scoredCandidates.map((c) => ({ name: c.candidate_name, criteria: c.score_by_dimension }));
  const directions = Object.fromEntries(Object.keys(weights).map((key) => [key, 'benefit']));

  let rankingResult;
  let job = null;
  try {
    rankingResult = rankFn(alternatives, weights, { directions });
    job = await analyticsJobsRepository.createJob({
      organizationId,
      requestedByUserId: sessionUser?.user_id || null,
      algorithmName: `multicriteria.${method}`,
      algorithmVersion: multicriteria.ALGORITHM_VERSION,
      params: { weights, candidateCount: alternatives.length },
      context: { module: 'comparador', project_name: payload.project_name || null },
    });
    await analyticsJobsRepository.completeJob(job.analytics_job_id, {
      result: { ranking: rankingResult.ranking.map((r) => ({ name: r.name, scoreTotal: r.scoreTotal, rank: r.rank })) },
      durationMs: Date.now() - startedAt,
    });
  } catch (error) {
    if (job) {
      await analyticsJobsRepository.failJob(job.analytics_job_id, { error: error.message, durationMs: Date.now() - startedAt });
    }
    throw new ApiError(400, `Error en el ranking multicriterio: ${error.message}`);
  }

  const scoreByName = new Map(scoredCandidates.map((c) => [c.candidate_name, c]));
  const ranked = rankingResult.ranking.map((row) => {
    const base = scoreByName.get(row.name);
    return {
      ...base,
      score_total: row.scoreTotal,
      rank_position: row.rank,
      ranking_method: method,
      analytics_job_id: job.analytics_job_id,
    };
  });

  return { ranked, weights, rankingMethod: method, analyticsJobId: job.analytics_job_id };
}

function buildPairwiseComparison(ranked) {
  const comparisons = [];
  for (let i = 0; i < ranked.length; i += 1) {
    for (let j = i + 1; j < ranked.length; j += 1) {
      const left = ranked[i];
      const right = ranked[j];
      const dimensions = Object.keys(left.score_by_dimension).map((dimension) => {
        const leftScore = Number(left.score_by_dimension[dimension] || 0);
        const rightScore = Number(right.score_by_dimension[dimension] || 0);
        return {
          dimension,
          left_score: leftScore,
          right_score: rightScore,
          delta: Number((leftScore - rightScore).toFixed(2)),
          winner: leftScore === rightScore ? 'tie' : (leftScore > rightScore ? left.candidate_name : right.candidate_name),
        };
      });
      comparisons.push({
        left_candidate: left.candidate_name,
        right_candidate: right.candidate_name,
        score_delta_total: Number((left.score_total - right.score_total).toFixed(2)),
        winner: left.score_total === right.score_total ? 'tie' : (left.score_total > right.score_total ? left.candidate_name : right.candidate_name),
        dimensions,
      });
    }
  }
  return comparisons;
}

async function runGeostrategicAnalysis(payload, sessionUser, organizationContext) {
  const organizationId = organizationContext?.organization_id || sessionUser?.organization_id;
  if (!organizationId) {
    throw new ApiError(403, 'No hay organización activa para ejecutar análisis.');
  }

  const { ranked, weights, rankingMethod, analyticsJobId } = await scoreCandidates(payload, organizationId, sessionUser);
  const run = await analysisRepository.createAnalysisRun({
    projectName: payload.project_name || 'Análisis territorial',
    city: payload.city || null,
    objective: payload.objective || 'Comparar alternativas territoriales mediante criterios trazables.',
    criteriaWeights: weights,
    requestedByUserId: sessionUser?.user_id || null,
    organizationId,
    metadata: {
      analysis_type: payload.analysis_type || 'expansion',
      mode: payload.mode || 'standard',
      ranking_method: rankingMethod,
      analytics_job_id: analyticsJobId,
      note: 'El análisis usa radio geométrico y no isócronas.',
    },
  });

  for (const candidate of ranked) {
    await analysisRepository.insertAnalysisResult({
      analysisRunId: run.analysis_run_id,
      rankPosition: candidate.rank_position,
      candidateName: candidate.candidate_name,
      locationId: candidate.location_id,
      scoreTotal: candidate.score_total,
      scoreByDimension: candidate.score_by_dimension,
      metrics: candidate.metrics,
      explanation: { criteria: candidate.explanation },
    });
  }

  const recommendationText = buildRecommendation(ranked);
  await analysisRepository.setAnalysisRecommendation(run.analysis_run_id, recommendationText, {
    top_candidate: ranked[0] || null,
    ranking: ranked.map((candidate) => ({
      rank_position: candidate.rank_position,
      candidate_name: candidate.candidate_name,
      score_total: candidate.score_total,
    })),
  });

  return {
    analysis_run_id: run.analysis_run_id,
    project_name: payload.project_name || 'Análisis territorial',
    city: payload.city || null,
    criteria_weights: weights,
    recommendation: recommendationText,
    ranking: ranked,
    created_at: run.created_at,
  };
}

async function compareCandidates(payload, sessionUser, organizationContext) {
  const organizationId = organizationContext?.organization_id || sessionUser?.organization_id;
  if (!organizationId) {
    throw new ApiError(403, 'No hay organización activa para ejecutar comparación.');
  }
  const candidates = Array.isArray(payload.candidates) ? payload.candidates : [];
  const candidateKeys = candidates.map((candidate, index) => {
    if (candidate.location_id) return `location:${candidate.location_id}`;
    if (candidate.id) return `id:${candidate.id}`;
    const lat = Number(candidate.lat);
    const lng = Number(candidate.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) ? `point:${lat.toFixed(6)}:${lng.toFixed(6)}` : `invalid:${index}`;
  });
  if (new Set(candidateKeys).size < 2) throw new ApiError(400, 'La comparación requiere al menos 2 candidatos distintos.');
  if (candidates.length > 6) throw new ApiError(400, 'La comparación admite máximo 6 candidatos.');

  const { ranked, weights, rankingMethod, analyticsJobId } = await scoreCandidates(payload, organizationId, sessionUser);
  const comparisonCandidates = payload.candidates.slice(0, 6).map((candidate) => {
    const geometry = candidate.geometry && JSON.stringify(candidate.geometry).length <= 100000 ? candidate.geometry : null;
    return {
      id: candidate.id || null,
      type: candidate.type || null,
      name: candidate.name || null,
      city: candidate.city || null,
      region: candidate.region || null,
      country: candidate.country || null,
      location_id: candidate.location_id || null,
      lat: candidate.lat == null ? null : Number(candidate.lat),
      lng: candidate.lng == null ? null : Number(candidate.lng),
      bbox: Array.isArray(candidate.bbox) && candidate.bbox.length === 4 ? candidate.bbox.map(Number) : null,
      geometry,
      source: candidate.source || null,
    };
  });

  let run;
  if (payload.analysis_run_id) {
    run = await getAnalysisRunById(payload.analysis_run_id, organizationId);
    const persistedCandidates = await analysisRepository.listProjectCandidates({
      analysisRunId: payload.analysis_run_id,
      organizationId,
    });
    if (persistedCandidates.length < 2) {
      throw new ApiError(409, 'El proyecto necesita al menos 2 candidatos persistidos antes de comparar.');
    }
    await analysisRepository.replaceAnalysisResults({ analysisRunId: payload.analysis_run_id, ranked });
    await analysisRepository.clearWorkflowStale({ analysisRunId: payload.analysis_run_id, organizationId });
    await analysisRepository.syncDependencyVersion({ analysisRunId: payload.analysis_run_id, organizationId, dependency: 'comparison', sourceDependency: 'candidates' });
    run = await analysisRepository.markComparisonCompleted({
      analysisRunId: payload.analysis_run_id,
      organizationId,
      criteriaWeights: weights,
      metadata: {
        analysis_type: 'comparison',
        mode: payload.mode || 'standard',
        ranking_method: rankingMethod,
        analytics_job_id: analyticsJobId,
        comparison_started_from: payload.source || 'advanced-comparator',
        comparison_candidates: comparisonCandidates,
      },
    });
  } else {
    run = await analysisRepository.createAnalysisRun({
      projectName: payload.project_name || 'Comparador avanzado',
      city: payload.city || null,
      objective: payload.objective || 'Comparar ubicaciones candidatas y priorizar la mejor alternativa.',
      criteriaWeights: weights,
      requestedByUserId: sessionUser?.user_id || null,
      organizationId,
      metadata: {
        analysis_type: 'comparison',
        mode: payload.mode || 'standard',
        ranking_method: rankingMethod,
        analytics_job_id: analyticsJobId,
        comparison_started_from: payload.source || 'advanced-comparator',
        comparison_candidates: comparisonCandidates,
      },
    });
    await analysisRepository.replaceAnalysisResults({ analysisRunId: run.analysis_run_id, ranked });
  }

  const recommendationText = buildRecommendation(ranked);
  await analysisRepository.setAnalysisRecommendation(
    run.analysis_run_id,
    recommendationText,
    {
      top_candidate: ranked[0] || null,
      ranking: ranked.map((candidate) => ({
        rank_position: candidate.rank_position,
        candidate_name: candidate.candidate_name,
        location_id: candidate.location_id,
        score_total: candidate.score_total,
      })),
    }
  );

  let sensitivity = null;
  if (ranked.length >= 2) {
    const alternatives = ranked.map((r) => ({ name: r.candidate_name, criteria: r.score_by_dimension }));
    const directions = Object.fromEntries(Object.keys(weights).map((key) => [key, 'benefit']));
    try {
      sensitivity = multicriteria.sensitivityAnalysis(alternatives, weights, {
        directions,
        method: rankingMethod,
        perturbationPct: 0.15,
      });
    } catch {
      sensitivity = null;
    }
  }

  await operationalEvents.emit({
    organizationId, analysisRunId: run.analysis_run_id, actorUserId: sessionUser?.user_id,
    eventType: 'comparison.completed', severity: 'success', title: 'Comparación completada',
    message: `${ranked.length} ubicaciones comparadas. Siguiente etapa: motor probabilístico.`,
    target: 'probability-engine', payload: { ranking_method: rankingMethod, candidate_count: ranked.length },
  });

  return {
    analysis_run_id: run.analysis_run_id,
    compared_at: run.created_at,
    project_name: payload.project_name || 'Comparador avanzado',
    city: payload.city || null,
    criteria_weights: weights,
    ranking_method: rankingMethod,
    analytics_job_id: analyticsJobId,
    recommendation: recommendationText,
    ranking: ranked,
    pairwise: buildPairwiseComparison(ranked),
    sensitivity,
  };
}

async function getAnalysisRunById(id, organizationId) {
  const run = await analysisRepository.getAnalysisRunByIdForOrganization(id, organizationId);
  if (!run) throw new ApiError(404, 'Análisis no encontrado.');
  return run;
}

async function listAnalysisRuns(organizationId, limit) {
  if (!organizationId) {
    throw new ApiError(403, 'No hay organización activa.');
  }
  return analysisRepository.listAnalysisRuns({ organizationId, limit });
}




async function createOperationalProject(payload, sessionUser, organizationContext, {idempotencyKey} = {}) {
  const organizationId = organizationContext?.organization_id || sessionUser?.organization_id;
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');
  const projectName = String(payload.project_name || '').trim();
  if (!projectName || projectName.length > 200) throw new ApiError(400, 'El nombre del proyecto debe tener entre 1 y 200 caracteres.');
  const territory = payload.territory && typeof payload.territory === 'object' ? payload.territory : null;
  if(payload.dataset_refs!=null&&(!Array.isArray(payload.dataset_refs)||payload.dataset_refs.length>10))throw new ApiError(400,'El proyecto admite hasta diez referencias geográficas.');
  if(territory?.geometry){if(JSON.stringify(territory.geometry).length>100000)throw new ApiError(413,'La geometría del proyecto es demasiado grande; no se descartó silenciosamente.');require('../domain/geographicCoverage').inspectGeoJSON({type:'FeatureCollection',features:[{type:'Feature',geometry:territory.geometry,properties:{}}]},{maxBytes:110000,maxFeatures:1});}
  const territoryGeometry = territory?.geometry && JSON.stringify(territory.geometry).length <= 100000
    ? territory.geometry
    : null;
  const project = await analysisRepository.createOperationalProject({
    idempotencyKey,
    projectName,
    city: payload.city || territory?.city || territory?.municipality || null,
    objective: payload.objective || 'Evaluar y comparar ubicaciones candidatas.',
    requestedByUserId: sessionUser?.user_id || null,
    organizationId,
    metadata: {
      territory: territory ? {
        id: territory.id || null,
        type: territory.type || territory.objectType || null,
        name: territory.name || territory.displayName || null,
        city: territory.city || territory.municipality || null,
        region: territory.region || null,
        country: territory.country || null,
        coordinates: territory.coordinates || (territory.lng != null && territory.lat != null ? [territory.lng, territory.lat] : null),
        bbox: territory.bbox || territory.bounds || null,
        geometry: territoryGeometry,
        source: territory.source || territory.provider || territory.provenance?.source || null,
      } : null,
      project_type: payload.project_type || 'custom',
      analysis_profile: payload.analysis_profile || { criteria: [] },
      analysis_context: payload.analysis_context || null,
      selected_assets: Array.isArray(payload.selected_assets) ? payload.selected_assets.slice(0, 100) : [],
      geo_snapshot_refs: Array.isArray(payload.dataset_refs) ? [...new Set(payload.dataset_refs)].slice(0,10) : [],
    },
  });
  // The durable event and audit have already committed with the project.
  // A websocket notification failure cannot turn a committed write into an HTTP failure.
  if(project.committedEvent){try{require('../realtime/operationalEvents').publishOperationalEvent(project.committedEvent);}catch{require('../infrastructure/safeLogger').logFailure('project.notification.unavailable',{code:'REALTIME_UNAVAILABLE'});}}
  return project;
}

async function listProjectCandidates(id, organizationId) {
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');
  await getAnalysisRunById(id, organizationId);
  return analysisRepository.listProjectCandidates({ analysisRunId: id, organizationId });
}

async function addProjectCandidate(id, locationId, sessionUser, organizationContext) {
  const organizationId = organizationContext?.organization_id || sessionUser?.organization_id;
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');
  await getAnalysisRunById(id, organizationId);
  const existing = await analysisRepository.listProjectCandidates({ analysisRunId: id, organizationId });
  if (existing.length >= 6 && !existing.some((row) => Number(row.location_id) === Number(locationId))) {
    throw new ApiError(409, 'El proyecto admite máximo 6 candidatos.');
  }
  const saved = await analysisRepository.addProjectCandidate({
    analysisRunId: id,
    locationId,
    organizationId,
    userId: sessionUser?.user_id || null,
  });
  if (!saved) throw new ApiError(404, 'Ubicación no encontrada en la organización.');
  const runAfterSelection = await getAnalysisRunById(id, organizationId);
  await analysisRepository.bumpDependencyVersion({ analysisRunId: Number(id), organizationId, dependency: 'candidates' });
  if (runAfterSelection.metadata?.comparison_completed_at || runAfterSelection.metadata?.probability_completed_at || runAfterSelection.metadata?.risk_reviewed_at) {
    await analysisRepository.invalidateDownstreamWorkflow({
      analysisRunId: Number(id), organizationId,
      reason: 'La selección de candidatos cambió después de ejecutar etapas dependientes.',
      source: 'candidate_added',
    });
    await operationalEvents.emit({
      organizationId, analysisRunId: Number(id), actorUserId: sessionUser?.user_id,
      eventType: 'workflow.stale', severity: 'critical', title: 'Resultados desactualizados',
      message: 'Se agregó un candidato después de la última comparación. Recalcula el Comparador.',
      target: 'portfolio-comparator', dedupeKey: `workflow-stale:${id}`,
      payload: { reason: 'candidate_added' },
    });
  }
  const candidates = await listProjectCandidates(id, organizationId);
  await operationalEvents.emit({
    organizationId, analysisRunId: Number(id), actorUserId: sessionUser?.user_id,
    eventType: candidates.length >= 2 ? 'candidates.ready' : 'candidate.selected',
    severity: candidates.length >= 2 ? 'success' : 'info',
    title: candidates.length >= 2 ? 'Candidatos listos para comparar' : 'Candidato seleccionado',
    message: `${candidates.length} candidato(s) persistidos en el proyecto.`,
    target: candidates.length >= 2 ? 'portfolio-comparator' : 'territorial-explorer',
    payload: { candidate_count: candidates.length, location_id: Number(locationId) },
  });
  return candidates;
}

async function removeProjectCandidate(id, locationId, sessionUser, organizationContext) {
  const organizationId = organizationContext?.organization_id || sessionUser?.organization_id;
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');
  const runBeforeChange = await getAnalysisRunById(id, organizationId);
  await analysisRepository.removeProjectCandidate({ analysisRunId: id, locationId, organizationId });
  await analysisRepository.bumpDependencyVersion({ analysisRunId: Number(id), organizationId, dependency: 'candidates' });
  const candidates = await listProjectCandidates(id, organizationId);
  if (runBeforeChange.metadata?.comparison_completed_at || runBeforeChange.metadata?.probability_completed_at || runBeforeChange.metadata?.risk_reviewed_at) {
    await analysisRepository.invalidateDownstreamWorkflow({
      analysisRunId: Number(id),
      organizationId,
      reason: 'La selección de candidatos cambió después de ejecutar etapas dependientes.',
      source: 'candidate_removed',
    });
    await operationalEvents.emit({
      organizationId, analysisRunId: Number(id), actorUserId: sessionUser?.user_id,
      eventType: 'workflow.stale', severity: 'critical',
      title: 'Resultados desactualizados',
      message: 'El proyecto cambió después de la última comparación. Recalcula el Comparador.',
      target: 'portfolio-comparator',
      dedupeKey: `workflow-stale:${id}`,
      payload: { reason: 'candidate_removed', candidate_count: candidates.length },
    });
  }
  await operationalEvents.emit({
    organizationId, analysisRunId: Number(id), actorUserId: sessionUser?.user_id,
    eventType: 'candidate.removed', severity: candidates.length < 2 ? 'warning' : 'info',
    title: 'Candidato eliminado',
    message: candidates.length < 2 ? 'El proyecto ya no tiene suficientes candidatos para comparar.' : `${candidates.length} candidatos permanecen seleccionados.`,
    target: 'territorial-explorer',
    payload: { candidate_count: candidates.length, location_id: Number(locationId) },
  });
  return candidates;
}

function validateProbabilityPayload(payload) {
  if (!payload || typeof payload !== 'object') throw new ApiError(400, 'Resultado probabilístico inválido.');
  require('./intelligenceContract.service').canonicalJson(payload);
  if (!payload.dataset_key) throw new ApiError(400, 'dataset_key es obligatorio.');
  if (!payload.selected_distribution) throw new ApiError(400, 'selected_distribution es obligatorio.');
  if (payload.data_mode != null && !['measured', 'derived', 'declared', 'procedural', 'insufficient_data'].includes(payload.data_mode)) {
    throw new ApiError(400, 'data_mode no es válido.');
  }
  if (payload.sample_size != null && (!Number.isInteger(Number(payload.sample_size)) || Number(payload.sample_size) < 0)) {
    throw new ApiError(400, 'sample_size debe ser un entero no negativo.');
  }
  if (payload.source_count != null && (!Number.isInteger(Number(payload.source_count)) || Number(payload.source_count) < 0)) {
    throw new ApiError(400, 'source_count debe ser un entero no negativo.');
  }
  if (payload.confidence_score != null && (!Number.isFinite(Number(payload.confidence_score)) || Number(payload.confidence_score) < 0 || Number(payload.confidence_score) > 1)) {
    throw new ApiError(400, 'confidence_score debe estar entre 0 y 1.');
  }
  const observation = payload.observation_evaluation || {};
  const numericFields = ['percentile', 'cdf', 'survival_probability'];
  numericFields.forEach((field) => {
    if (observation[field] != null && !Number.isFinite(Number(observation[field]))) {
      throw new ApiError(400, `observation_evaluation.${field} debe ser numérico.`);
    }
  });
}

async function saveProbabilityResult(id, payload, sessionUser, organizationContext) {
  const organizationId = organizationContext?.organization_id || sessionUser?.organization_id;
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');
  await getAnalysisRunById(id, organizationId);
  validateProbabilityPayload(payload);
  const probabilityResult = {
    algorithm: payload.algorithm || 'backstage.probability.distribution_fit',
    dataset_key: payload.dataset_key,
    dataset_label: payload.dataset_label || payload.dataset_key,
    algorithm_version: payload.algorithm_version || null,
    data_mode: payload.data_mode || null,
    sample_size: payload.sample_size == null ? null : Number(payload.sample_size),
    confidence_score: payload.confidence_score == null ? null : Number(payload.confidence_score),
    confidence_method: payload.confidence_method || null,
    source_count: payload.source_count == null ? null : Number(payload.source_count),
    missing_inputs: Array.isArray(payload.missing_inputs) ? payload.missing_inputs : [],
    data_quality: payload.data_quality && typeof payload.data_quality === 'object' ? payload.data_quality : null,
    provenance: payload.provenance && typeof payload.provenance === 'object' ? payload.provenance : null,
    selected_distribution: payload.selected_distribution,
    selected_distribution_parameters: payload.selected_distribution_parameters || null,
    thresholds: payload.thresholds || null,
    tail_thresholds: payload.tail_thresholds || null,
    observation_evaluation: payload.observation_evaluation || {},
    integral_validation: payload.integral_validation || {},
    heuristic_note: payload.heuristic_note || null,
    source: payload.source || 'probability-engine',
    recorded_at: new Date().toISOString(),
  };
  const { hash } = require('./intelligenceContract.service');
  probabilityResult.evidence = {
    contract_version: 'backstage-imported-probability-1',
    summary_sha256: hash(probabilityResult),
    verification: 'declared_summary_only',
    reproducible: false,
    missing_inputs: ['original_sample', 'original_engine_environment'],
    note: 'Se conserva el resumen aportado, sus parámetros y procedencia; no se ha ejecutado ni certificado su ajuste en el servidor.',
  };
  const updated = await analysisRepository.saveProbabilityResult({
    analysisRunId: id,
    organizationId,
    probabilityResult,
    userId: sessionUser?.user_id || null,
  });
  if (!updated) throw new ApiError(404, 'Análisis no encontrado.');
  await analysisRepository.syncDependencyVersion({ analysisRunId: Number(id), organizationId, dependency: 'probability', sourceDependency: 'comparison' });
  await operationalEvents.emit({
    organizationId, analysisRunId: Number(id), actorUserId: sessionUser?.user_id,
    eventType: 'probability.completed', severity: 'success', title: 'Análisis probabilístico completado',
    message: `Distribución seleccionada: ${probabilityResult.selected_distribution}.`,
    target: 'intelligence-evaluations', payload: { dataset_key: probabilityResult.dataset_key, selected_distribution: probabilityResult.selected_distribution },
  });
  return { analysis_run_id: Number(id), probability_completed: true, probability_result: probabilityResult, updated_at: updated.updated_at };
}

async function getProbabilityResult(id, organizationId) {
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');
  const result = await analysisRepository.getProbabilityResult({ analysisRunId: id, organizationId });
  if (!result) throw new ApiError(404, 'Análisis no encontrado.');
  return result;
}


const RISK_THRESHOLDS = Object.freeze({
  medium: 0.20,
  high: 0.40,
  critical: 0.70,
  criticalComponent: 0.80,
});

function classifyOperationalRisk(row) {
  if (!row.risk_id) return { severity: 'missing', average: null, max_component: null, critical_component: null };
  const components = {
    flood_risk: row.flood_risk,
    landslide_risk: row.landslide_risk,
    crime_risk: row.crime_risk,
    climate_exposure: row.climate_exposure,
  };
  const valid = Object.entries(components)
    .map(([key, value]) => [key, Number(value)])
    .filter(([, value]) => Number.isFinite(value));
  if (!valid.length) return { severity: 'missing', average: null, max_component: null, critical_component: null };
  const average = valid.reduce((sum, [, value]) => sum + value, 0) / valid.length;
  const [maxKey, maxValue] = valid.reduce((max, item) => item[1] > max[1] ? item : max, valid[0]);
  let severity = 'low';
  if (average >= RISK_THRESHOLDS.critical || maxValue >= RISK_THRESHOLDS.criticalComponent) severity = 'critical';
  else if (average >= RISK_THRESHOLDS.high) severity = 'high';
  else if (average >= RISK_THRESHOLDS.medium) severity = 'medium';
  return {
    severity,
    average: Number(average.toFixed(4)),
    max_component: Number(maxValue.toFixed(4)),
    critical_component: maxValue >= RISK_THRESHOLDS.criticalComponent ? maxKey : null,
  };
}

async function getOperationalRisks(id, organizationId) {
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');
  await getAnalysisRunById(id, organizationId);
  const rows = await analysisRepository.getOperationalRisksByRun({ analysisRunId: id, organizationId });
  const locations = rows.map((row) => ({ ...row, classification: classifyOperationalRisk(row) }));
  const counts = locations.reduce((acc, row) => {
    acc[row.classification.severity] = (acc[row.classification.severity] || 0) + 1;
    return acc;
  }, { low: 0, medium: 0, high: 0, critical: 0, missing: 0 });
  return {
    analysis_run_id: Number(id),
    thresholds: RISK_THRESHOLDS,
    total_locations: locations.length,
    assessed_locations: locations.length - counts.missing,
    coverage_pct: locations.length ? Number((((locations.length - counts.missing) / locations.length) * 100).toFixed(1)) : 0,
    counts,
    requires_attention: counts.high > 0 || counts.critical > 0 || counts.missing > 0,
    locations,
  };
}

async function reviewOperationalRisks(id, sessionUser, organizationContext) {
  const organizationId = organizationContext?.organization_id || sessionUser?.organization_id;
  const summary = await getOperationalRisks(id, organizationId);
  if (summary.counts.missing > 0) {
    throw new ApiError(409, 'No se puede cerrar la revisión: hay ubicaciones del proyecto sin evaluación de riesgo.');
  }
  const updated = await analysisRepository.saveRiskReview({
    analysisRunId: id,
    organizationId,
    userId: sessionUser?.user_id || null,
    riskSummary: {
      counts: summary.counts,
      coverage_pct: summary.coverage_pct,
      requires_attention: summary.requires_attention,
      thresholds: summary.thresholds,
    },
  });
  if (!updated) throw new ApiError(404, 'Análisis no encontrado.');
  await analysisRepository.syncDependencyVersion({ analysisRunId: Number(id), organizationId, dependency: 'risk', sourceDependency: 'probability' });
  await operationalEvents.emit({
    organizationId, analysisRunId: Number(id), actorUserId: sessionUser?.user_id,
    eventType: 'risk.reviewed',
    severity: summary.counts.critical > 0 ? 'critical' : summary.counts.high > 0 ? 'warning' : 'success',
    title: summary.counts.critical > 0 ? 'Riesgo crítico detectado' : 'Revisión de riesgos completada',
    message: `Críticos: ${summary.counts.critical}. Altos: ${summary.counts.high}. Cobertura: ${summary.coverage_pct}%.`,
    target: 'intelligence-recommendations', payload: { counts: summary.counts, coverage_pct: summary.coverage_pct },
  });
  return { ...summary, reviewed: true, reviewed_at: updated.metadata?.risk_reviewed_at || updated.updated_at };
}

function buildOperationalTimeline(run) {
  const metadata = run.metadata || {};
  const resultCount = Number(run.result_count || 0);
  const candidateCount = Number(run.candidate_count || 0);
  const hasComparison = resultCount > 0;
  const probabilityCompleted = Boolean(metadata.probability_completed_at);
  const riskReviewed = Boolean(metadata.risk_reviewed_at);
  const recommendationGenerated = Boolean(metadata.operational_recommendation_generated_at);
  const recommendationReviewed = Boolean(metadata.operational_recommendation_reviewed_at);
  const recommendationDecision = metadata.operational_recommendation_decision || null;
  const reportGenerated = Boolean(metadata.report_generated_at);
  const stale = Boolean(metadata.workflow_stale);

  const steps = [
    {
      key: 'exploration',
      label: 'Candidatos',
      target: 'territorial-explorer',
      status: candidateCount >= 2 ? 'completed' : 'pending',
      completed_at: candidateCount >= 2 ? run.updated_at : null,
      count: candidateCount,
    },
    {
      key: 'comparison',
      label: 'Comparación',
      target: 'portfolio-comparator',
      status: stale ? 'stale' : hasComparison ? 'completed' : candidateCount >= 2 ? 'pending' : 'blocked',
      completed_at: hasComparison ? run.created_at : null,
    },
    {
      key: 'probability',
      label: 'Probabilidad',
      target: 'probability-engine',
      status: stale ? 'stale' : probabilityCompleted ? 'completed' : hasComparison ? 'pending' : 'blocked',
      completed_at: metadata.probability_completed_at || null,
    },
    {
      key: 'risk',
      label: 'Riesgos',
      target: 'intelligence-evaluations',
      status: stale ? 'stale' : riskReviewed ? 'completed' : probabilityCompleted ? 'pending' : 'blocked',
      completed_at: metadata.risk_reviewed_at || null,
      detail: metadata.risk_review || null,
    },
    {
      key: 'recommendation',
      label: 'Recomendación',
      target: 'intelligence-recommendations',
      status: stale ? 'stale' : recommendationReviewed
        ? (recommendationDecision === 'approved' ? 'completed' : 'rejected')
        : recommendationGenerated
          ? 'pending_review'
          : riskReviewed
            ? 'pending'
            : 'blocked',
      completed_at: metadata.operational_recommendation_reviewed_at || metadata.operational_recommendation_generated_at || null,
      decision: recommendationDecision,
    },
    {
      key: 'completion',
      label: 'Cierre operativo',
      target: 'reports',
      status: stale ? 'blocked' : reportGenerated
        ? 'completed'
        : recommendationDecision === 'approved'
          ? 'pending'
          : 'blocked',
      completed_at: metadata.report_generated_at || null,
    },
  ];

  return {
    steps,
    completed_steps: steps.filter((step) => step.status === 'completed').length,
    total_steps: steps.length,
    progress_pct: Number(((steps.filter((step) => step.status === 'completed').length / steps.length) * 100).toFixed(1)),
  };
}

function deriveOperationalState(run) {
  const metadata = run.metadata || {};
  const resultCount = Number(run.result_count || 0);
  const candidateCount = Number(run.candidate_count || 0);
  const probabilityCompleted = Boolean(metadata.probability_completed_at);
  const riskReviewed = Boolean(metadata.risk_reviewed_at);
  const riskReview = metadata.risk_review || null;
  const recommendationGenerated = Boolean(metadata.operational_recommendation_generated_at);
  const recommendationReviewed = Boolean(metadata.operational_recommendation_reviewed_at);
  const recommendationDecision = metadata.operational_recommendation_decision || null;
  const reportGenerated = Boolean(metadata.report_generated_at);
  const stale = Boolean(metadata.workflow_stale);

  if (stale) {
    return { state: 'stale', label: 'Recalculo requerido', next_action: 'Recalcular Comparador', target: 'portfolio-comparator', blocked_reason: metadata.workflow_stale_reason || 'Datos de entrada modificados.' };
  }
  if (run.status === 'failed') {
    return { state: 'blocked', label: 'Bloqueado', next_action: 'Revisar ejecución', target: 'reports' };
  }
  if (candidateCount === 0 && resultCount === 0) {
    return { state: 'exploring', label: 'Exploración', next_action: 'Explorar territorio', target: 'territorial-explorer' };
  }
  if (candidateCount === 1 && resultCount === 0) {
    return { state: 'selecting_candidates', label: '1 candidato', next_action: 'Seleccionar más candidatos', target: 'territorial-explorer' };
  }
  if (candidateCount >= 2 && resultCount === 0) {
    return { state: 'candidates_ready', label: 'Candidatos listos', next_action: 'Comparar ubicaciones', target: 'portfolio-comparator' };
  }
  if (!probabilityCompleted) {
    return { state: 'probability_pending', label: 'Probabilidad pendiente', next_action: 'Abrir motor probabilístico', target: 'probability-engine' };
  }
  if (!riskReviewed) {
    return { state: 'risk_review_pending', label: 'Riesgos por revisar', next_action: 'Revisar riesgos', target: 'intelligence-evaluations' };
  }
  if (!recommendationGenerated) {
    return {
      state: riskReview?.counts?.critical > 0 ? 'critical_risk_reviewed' : 'recommendation_pending',
      label: riskReview?.counts?.critical > 0 ? 'Riesgo crítico revisado' : 'Recomendación pendiente',
      next_action: 'Generar recomendación',
      target: 'intelligence-recommendations',
    };
  }
  if (!recommendationReviewed) {
    return { state: 'recommendation_review_pending', label: 'Recomendación por revisar', next_action: 'Revisar recomendación', target: 'intelligence-recommendations' };
  }
  if (recommendationDecision === 'rejected') {
    return { state: 'recommendation_rejected', label: 'Recomendación rechazada', next_action: 'Revisar proyecto', target: 'intelligence-recommendations' };
  }
  if (!reportGenerated) {
    return { state: 'recommended', label: 'Recomendación aprobada', next_action: 'Completar flujo', target: 'reports' };
  }
  return { state: 'report_ready', label: 'Flujo completado', next_action: 'Abrir resultado', target: 'reports' };
}

async function listOperationalBoard(organizationId, limit) {
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');
  const rows = await analysisRepository.listOperationalBoard({ organizationId, limit });
  const businessPolicy = await require('./businessRules.service').service.get(organizationId);
  const now = Date.now();
  return rows.map((run) => {
    const workflow = deriveOperationalState(run);
    const timeline = buildOperationalTimeline(run);
    const referenceTime = new Date(run.updated_at || run.created_at).getTime();
    const ageHours = Number.isNaN(referenceTime) ? 0 : (now - referenceTime) / 3600000;
    const slaHours = businessPolicy.rules.sla_hours[workflow.state] ?? businessPolicy.rules.sla_hours.default;
    const slaBreached = !['report_ready'].includes(workflow.state) && ageHours > slaHours;
    const criticalRisk = Number(run.metadata?.risk_review?.counts?.critical || 0);
    const priority = workflow.state === 'stale' || criticalRisk > 0 || slaBreached ? 'critical'
      : ['blocked', 'recommendation_review_pending', 'recommendation_rejected'].includes(workflow.state) ? 'high'
        : 'normal';
    const health = workflow.state === 'report_ready' ? 100
      : Math.max(0, Math.round(timeline.progress_pct - (workflow.state === 'stale' ? 35 : 0) - (slaBreached ? 15 : 0)));
    return {
      ...run, workflow, timeline, priority, health,
      sla: { breached: slaBreached, age_hours: Number(ageHours.toFixed(1)), limit_hours: slaHours, basis: businessPolicy.rules.basis, policy_version: businessPolicy.rules.version, policy_revision: businessPolicy.revision, policy_sha256: businessPolicy.sha256, clock: businessPolicy.rules.sla_clock },
      blocked_reason: workflow.blocked_reason || (slaBreached ? `La etapa actual supera el SLA de ${slaHours} horas.` : null),
    };
  }).sort((a, b) => {
    const rank = { critical: 0, high: 1, normal: 2 };
    return rank[a.priority] - rank[b.priority] || b.sla.age_hours - a.sla.age_hours;
  });
}


async function generateOperationalReport(id, sessionUser, organizationContext) {
  const organizationId = organizationContext?.organization_id || sessionUser?.organization_id;
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');

  const run = await getAnalysisRunById(id, organizationId);
  const metadata = run.metadata || {};
  if (!metadata.probability_completed_at) {
    throw new ApiError(409, 'El proyecto no ha completado el análisis probabilístico.');
  }
  if (!metadata.risk_reviewed_at) {
    throw new ApiError(409, 'El proyecto no ha completado la revisión de riesgos.');
  }
  if (metadata.operational_recommendation_decision !== 'approved') {
    throw new ApiError(409, 'La recomendación operacional debe estar aprobada antes de cerrar el proyecto.');
  }

  const recommendation = await analysisRepository.getLatestOperationalRecommendation({
    analysisRunId: id,
    organizationId,
  });
  if (!recommendation || recommendation.status !== 'approved') {
    throw new ApiError(409, 'No existe una recomendación operacional aprobada para este proyecto.');
  }

  const riskRows = await analysisRepository.getOperationalRisksByRun({ analysisRunId: id, organizationId });
  const snapshot = {
    workflow_version: 1,
    project_name: run.project_name,
    city: run.city,
    top_candidate: run.ranking?.[0] || null,
    probability_result: metadata.probability_result || null,
    risk_review: metadata.risk_review || null,
    recommendation: {
      recommendation_id: recommendation.recommendation_id,
      status: recommendation.status,
      title: recommendation.title,
      priority: recommendation.priority,
      confidence: recommendation.confidence,
      expected_impact: recommendation.expected_impact,
      decision_notes: recommendation.review_notes,
    },
    evaluated_risk_locations: riskRows.length,
  };

  const updated = await analysisRepository.markReportGenerated({
    analysisRunId: id,
    organizationId,
    userId: sessionUser?.user_id || null,
    snapshot,
  });
  if (!updated) throw new ApiError(404, 'Análisis no encontrado.');

  await operationalEvents.emit({
    organizationId, analysisRunId: Number(id), actorUserId: sessionUser?.user_id,
    eventType: 'workflow.completed', severity: 'success', title: 'Flujo operativo completado',
    message: `El proyecto ${run.project_name} completó todas las etapas operativas.`,
    target: 'mission-control',
  });

  return {
    analysis_run_id: Number(id),
    workflow_state: 'report_ready',
    completed: true,
    completed_at: updated.metadata?.report_generated_at || updated.updated_at,
    snapshot,
  };
}

async function getPrintableReport(id, organizationId) {
  const run = await getAnalysisRunById(id, organizationId);
  const generatedAt = new Date().toISOString();
  const topCandidate = run.ranking?.[0];
  return {
    analysis_run_id: run.analysis_run_id,
    generated_at: generatedAt,
    header: {
      project_name: run.project_name,
      city: run.city,
      objective: run.objective,
      status: run.status,
      created_at: run.created_at,
    },
    executive_summary: run.recommendation_text,
    criteria_weights: run.criteria_weights || {},
    top_candidate: topCandidate || null,
    ranking: run.ranking || [],
    appendix: {
      recommendation_payload: run.recommendation_payload || {},
      updated_at: run.updated_at,
    },
  };
}


async function executeOperationalCommand(id, command, payload, sessionUser, organizationContext) {
  const organizationId = organizationContext?.organization_id || sessionUser?.organization_id;
  if (!organizationId) throw new ApiError(403, 'No hay organización activa.');
  const commands = new Set(['recalculate_comparison', 'retry_probability', 'reopen_risk_review', 'regenerate_recommendation', 'reset_from_stage']);
  if (!commands.has(command)) throw new ApiError(400, 'Comando operacional no soportado.');

  let target;
  let stage;
  if (command === 'recalculate_comparison') { stage = 'comparison'; target = 'portfolio-comparator'; }
  if (command === 'retry_probability') { stage = 'probability'; target = 'probability-engine'; }
  if (command === 'reopen_risk_review') { stage = 'risk'; target = 'intelligence-evaluations'; }
  if (command === 'regenerate_recommendation') { stage = 'recommendation'; target = 'intelligence-recommendations'; }
  if (command === 'reset_from_stage') {
    stage = payload?.stage;
    target = ({ comparison:'portfolio-comparator', probability:'probability-engine', risk:'intelligence-evaluations', recommendation:'intelligence-recommendations' })[stage];
    if (!target) throw new ApiError(400, 'Etapa de reinicio inválida.');
  }

  const source = payload?.source || 'manual';
  const tracked = await commandExecution.executeTracked({
    organizationId,
    analysisRunId: Number(id),
    actorUserId: sessionUser?.user_id || null,
    source,
    command,
    stage,
    inputPayload: { stage, reason: payload?.reason || null },
  }, async (correlationId) => {
    const run = await getAnalysisRunById(id, organizationId);
    const updated = await analysisRepository.resetWorkflowFromStage({ analysisRunId: Number(id), organizationId, stage });
    if (!updated) throw new ApiError(404, 'Proyecto operativo no encontrado.');

    const result = { analysis_run_id: Number(id), command, stage, target, status: 'ready', correlation_id: correlationId };
    await operationalEvents.emit({
      organizationId, analysisRunId: Number(id), actorUserId: sessionUser?.user_id,
      eventType: 'workflow.command', severity: 'info',
      title: 'Comando operacional ejecutado',
      message: `${command}: el workflow fue reabierto desde ${stage}.`,
      target,
      payload: { command, stage, previous_state: run.status, source, correlation_id: correlationId },
    });
    return result;
  });

  return { ...tracked.result, execution_id: tracked.execution.command_execution_id };
}

module.exports = {
  runGeostrategicAnalysis,
  compareCandidates,
  createOperationalProject,
  listProjectCandidates,
  addProjectCandidate,
  removeProjectCandidate,
  getAnalysisRunById,
  listAnalysisRuns,
  getPrintableReport,
  generateOperationalReport,
  listOperationalBoard,
  saveProbabilityResult,
  getProbabilityResult,
  getOperationalRisks,
  reviewOperationalRisks,
  executeOperationalCommand,
  buildDimensionScores,
};
