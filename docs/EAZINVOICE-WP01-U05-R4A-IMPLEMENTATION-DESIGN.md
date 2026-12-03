# U05-R4A R4B implementation design

R4B should:

1. Resolve ordinary public child/parent relations independently and reject partitions/inheritance not explicitly supported.
2. Resolve expected attributes, types, target index and operator-family identities from the relationship contract.
3. Verify legacy presence/absence and complete legacy semantics independently from replacement semantics.
4. Construct expected dependency tuples from symbolic identities, then compare both set differences and multiplicity.
5. Resolve each trigger role independently and compare each incoming tuple exactly.
6. Reject unresolved operator, historical CASCADE, unsupported relation, duplicate, missing or unexpected catalog states.
7. Preserve `BEGIN READ ONLY`, the ten-second timeout and the existing execution lockout.

No implementation was changed in R4A. This design is not an execution authorization.
