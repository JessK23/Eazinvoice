import { createPostgresIdentityRepository } from "./postgres-identity-repository.js";

export function createKycAuthorizationAdapter({ query } = {}) {
  const identity = createPostgresIdentityRepository({ query });
  return Object.freeze({
    async authorize({ actorUserId, requestedBusinessId }) {
      if (!actorUserId || !requestedBusinessId) throw new Error("Explicit authorized company context is required.");
      const business = await identity.resolveAuthorizedBusiness(actorUserId, requestedBusinessId);
      if (!business) throw new Error("Authorized company context is required.");
      return { source: "server-authorized", userId: String(actorUserId), businessId: business.id, authorizationSource: "postgres-identity" };
    },
  });
}
