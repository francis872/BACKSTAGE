// Read model joining the existing global identity, memberships and active organizations.
// The caller owns identifier validation, role policy and the transaction lifetime.
async function findActiveMemberships(db,userId,session){
  const options={session};
  const user=await db.collection('identity_users').findOne({user_id:userId},options);
  if(!user||user.status==='disabled')return [];
  const memberships=await db.collection('identity_memberships').find({user_id:userId},options).toArray();
  if(!memberships.length)return [];
  const organizations=await db.collection('identity_organizations').find({organization_id:{$in:memberships.map(item=>item.organization_id)},status:'active'},options).toArray();
  const byId=new Map(organizations.map(item=>[item.organization_id,item]));
  return memberships.filter(item=>byId.has(item.organization_id)).map(item=>({organization_id:item.organization_id,organization_slug:byId.get(item.organization_id).slug,organization_name:byId.get(item.organization_id).name,role:item.role}));
}
module.exports={findActiveMemberships};
