ALTER TABLE "User" ADD CONSTRAINT "User_login_identity_check" CHECK (
  (role = 'VOTER' AND nim IS NOT NULL AND "adminUsername" IS NULL) OR
  (role = 'ADMIN' AND nim IS NULL AND "adminUsername" IS NOT NULL)
);
ALTER TABLE "Event" ADD CONSTRAINT "Event_schedule_check" CHECK ("startsAt" IS NULL OR "endsAt" IS NULL OR "startsAt" < "endsAt");
ALTER TABLE "Category" ADD CONSTRAINT "Category_selection_bounds_check" CHECK (
  ("selectionType" = 'SINGLE' AND "minSelections" = 1 AND "maxSelections" = 1) OR
  ("selectionType" = 'PAIR' AND "minSelections" = 2 AND "maxSelections" = 2) OR
  ("selectionType" = 'MULTIPLE' AND "minSelections" BETWEEN 1 AND "maxSelections" AND "maxSelections" <= 100)
);
ALTER TABLE "Ballot" ADD CONSTRAINT "Ballot_status_timestamp_check" CHECK ((status = 'SUBMITTED') = ("submittedAt" IS NOT NULL));
