// Additive indexes; originals and snapshots have no TTL or destructive migration.
const INDEXES={
 geo_repositories:[[{organization_id:1,repository_id:1},{unique:true}],[{organization_id:1,name:1},{unique:true}]],
 geo_snapshots:[[{organization_id:1,snapshot_id:1},{unique:true}],[{organization_id:1,dataset_id:1,revision:1},{unique:true}],[{organization_id:1,repository_id:1,content_sha256:1,metadata_sha256:1},{unique:true}],[{coverage_geometry:'2dsphere'},{}]],
 geo_chunks:[[{organization_id:1,snapshot_id:1,position:1},{unique:true}]],
 geo_references:[[{organization_id:1,snapshot_id:1,target_kind:1,target_id:1},{unique:true}]],
 geo_quotas:[],
};
module.exports={INDEXES};
