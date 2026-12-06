# Visible curriculum delete actions

Schemes of Work and Lesson Plans now display labelled delete buttons directly on their document cards. Previously these actions were inside the More menu. Records of Work now uses a labelled Delete record button instead of an icon alone.

Existing API routes and backend permissions are unchanged. Confirmation is required before a delete request. Scheme deletion also removes its syllabus coverage plan because they share the same stored entity; the confirmation explains this. Linked documents are protected: Records of Work must be removed before their lesson plan, and linked teaching records and lesson plans before their scheme. Teachers retain ownership and approval restrictions. Review-only curriculum staff retain their existing access restrictions.

Scheme and lesson-plan deletion now show a busy state, prevent duplicate delete requests, and report success or failure within the page. A failed response does not remove an item from the list. Record deletion also checks the response before updating the list.

Files changed: `SchemesView.tsx` and `RecordsOfWorkView.tsx`. No database migrations or data operations were performed.

Verification: 64 existing tests passed across `record_of_work_deletion.test.ts` and `director_planning_pack.test.ts`, covering ownership, cross-school access, approved evidence, tracker cleanup and linked-document protection. Frontend type checking passed. No delete operation was run against the user's database or production.
