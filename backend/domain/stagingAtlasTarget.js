// Approved staging resources observed through the owner's authenticated Atlas session.
// These identifiers contain no database credentials and never identify production.
const ATLAS = Object.freeze({ projectId: '6ae0e2120349e62a8663053c', projectName: 'BACKSTAGE-STAGING', clusterId: '6ae0e23c0349e62a8663ebe8', clusterName: 'Cluster0', host: 'cluster0.qkymb6v.mongodb.net' });
function reject() { const e = new Error('El recurso Atlas no coincide con el proyecto y clúster de staging autorizados.'); e.code = 'STAGING_ATLAS_RESOURCE_INVALID'; throw e; }
function validateResources(project, cluster) {
  let host; try { host = new URL(cluster?.connectionStrings?.standardSrv).hostname; } catch { reject(); }
  if (project?.id !== ATLAS.projectId || project?.name !== ATLAS.projectName || cluster?.id !== ATLAS.clusterId || cluster?.name !== ATLAS.clusterName || cluster?.groupId !== ATLAS.projectId || host !== ATLAS.host || cluster.stateName !== 'IDLE' || cluster.paused) reject();
  return { project_id: ATLAS.projectId, cluster_id: ATLAS.clusterId, host, control_plane_verified: true };
}
function validateUser(user) {
  if (user?.username !== 'backstage_staging_app' || user.databaseName !== 'admin' || user.groupId !== ATLAS.projectId || user.roles?.length !== 1 || user.roles[0]?.roleName !== 'readWrite' || user.roles[0]?.databaseName !== 'backstage_staging_20261027' || user.scopes?.length !== 1 || user.scopes[0]?.type !== 'CLUSTER' || user.scopes[0]?.name !== ATLAS.clusterName) reject();
  return true;
}
module.exports = { ATLAS, validateResources, validateUser };
