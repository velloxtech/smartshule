# Residential address corrections

Existing/imported `residentialAddress` correction requests could be listed for review but failed approval because the review switch did not support that field. `TeacherUseCases.reviewCorrectionRequest` now trims and validates the proposed address, updates the teacher, marks the request approved and uses the existing audit trail. Rejection preserves the address, unsupported fields remain rejected, and already-reviewed requests cannot be reapplied.

Residential address remains a self-service profile field. The restricted-field submission list and existing administrator review permissions are unchanged; no new approval step was introduced. No schema or seed changes are needed, and existing requests can be reviewed without recreation.

Four focused tests in `tests/unit/teacher_address_correction.test.ts` pass, covering approval/audit, rejection, invalid input and repeated approval. The backend build passes. Reload the local backend to activate the fix; no database reset or production deployment was performed.
