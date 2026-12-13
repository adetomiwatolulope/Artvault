-- Database-level immutability guarantees for verified artwork records,
-- provenance history, and the append-only audit log.
-- These complement (do not replace) service-layer authorization.

CREATE OR REPLACE FUNCTION artvault_prevent_verified_artwork_mutation()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('VERIFIED', 'DISPUTED') THEN
      RAISE EXCEPTION 'Verified artwork records cannot be deleted' USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status IN ('VERIFIED', 'DISPUTED') THEN
    IF NEW.artistProfileId IS DISTINCT FROM OLD.artistProfileId
       OR NEW.registrationRequestId IS DISTINCT FROM OLD.registrationRequestId
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.medium IS DISTINCT FROM OLD.medium
       OR NEW.dimensions IS DISTINCT FROM OLD.dimensions
       OR NEW.creationDate IS DISTINCT FROM OLD.creationDate
       OR NEW.createdAt IS DISTINCT FROM OLD.createdAt
       OR NEW.priceAmountMinor IS DISTINCT FROM OLD.priceAmountMinor
       OR NEW.priceCurrency IS DISTINCT FROM OLD.priceCurrency
       OR NEW.priceType IS DISTINCT FROM OLD.priceType THEN
      RAISE EXCEPTION 'Verified artwork core fields are immutable; record an addendum instead' USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.status NOT IN ('VERIFIED', 'DISPUTED') THEN
      RAISE EXCEPTION 'Verified artwork status cannot move back to %', NEW.status USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS artvault_verified_artwork_immutable ON "Artwork";
CREATE TRIGGER artvault_verified_artwork_immutable
BEFORE UPDATE OR DELETE ON "Artwork"
FOR EACH ROW EXECUTE FUNCTION artvault_prevent_verified_artwork_mutation();

CREATE OR REPLACE FUNCTION artvault_prevent_ownership_history_mutation()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Ownership history records cannot be deleted' USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.artworkId IS DISTINCT FROM OLD.artworkId
     OR NEW.ownerId IS DISTINCT FROM OLD.ownerId
     OR NEW.startedAt IS DISTINCT FROM OLD.startedAt THEN
    RAISE EXCEPTION 'Ownership history identity fields are immutable' USING ERRCODE = 'check_violation';
  END IF;

  IF OLD.endedAt IS NOT NULL AND NEW.endedAt IS DISTINCT FROM OLD.endedAt THEN
    RAISE EXCEPTION 'A closed ownership record cannot be reopened or re-dated' USING ERRCODE = 'check_violation';
  END IF;

  IF OLD.endedAt IS NULL AND NEW.endedAt IS NOT NULL AND NEW.endedAt < OLD.startedAt THEN
    RAISE EXCEPTION 'Ownership end date cannot precede its start date' USING ERRCODE = 'check_violation';
  END IF;

  IF OLD.possiblyOutdated AND NOT NEW.possiblyOutdated THEN
    RAISE EXCEPTION 'An ownership record marked possibly outdated cannot be silently cleared' USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS artvault_ownership_history_immutable ON "OwnershipRecord";
CREATE TRIGGER artvault_ownership_history_immutable
BEFORE UPDATE OR DELETE ON "OwnershipRecord"
FOR EACH ROW EXECUTE FUNCTION artvault_prevent_ownership_history_mutation();

CREATE OR REPLACE FUNCTION artvault_prevent_audit_log_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AuditLog is append-only' USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS artvault_audit_log_append_only ON "AuditLog";
CREATE TRIGGER artvault_audit_log_append_only
BEFORE UPDATE OR DELETE ON "AuditLog"
FOR EACH ROW EXECUTE FUNCTION artvault_prevent_audit_log_mutation();

CREATE OR REPLACE FUNCTION artvault_prevent_addendum_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Artwork addenda are append-only corrections' USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS artvault_addendum_append_only ON "ArtworkAddendum";
CREATE TRIGGER artvault_addendum_append_only
BEFORE UPDATE OR DELETE ON "ArtworkAddendum"
FOR EACH ROW EXECUTE FUNCTION artvault_prevent_addendum_mutation();

CREATE OR REPLACE FUNCTION artvault_prevent_verified_file_mutation()
RETURNS trigger AS $$
DECLARE
  parent_status "ArtworkStatus";
BEGIN
  SELECT status INTO parent_status FROM "Artwork" WHERE id = OLD."artworkId";
  IF parent_status IN ('VERIFIED', 'DISPUTED') THEN
    RAISE EXCEPTION 'Files attached to verified artwork records are immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS artvault_verified_image_immutable ON "ArtworkImage";
CREATE TRIGGER artvault_verified_image_immutable
BEFORE UPDATE OR DELETE ON "ArtworkImage"
FOR EACH ROW EXECUTE FUNCTION artvault_prevent_verified_file_mutation();

DROP TRIGGER IF EXISTS artvault_verified_certificate_immutable ON "Certificate";
CREATE TRIGGER artvault_verified_certificate_immutable
BEFORE UPDATE OR DELETE ON "Certificate"
FOR EACH ROW EXECUTE FUNCTION artvault_prevent_verified_file_mutation();
