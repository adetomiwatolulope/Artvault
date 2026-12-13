/**
 * Provider-agnostic identity verification boundary.
 *
 * The PRD does not select a KYC provider or verification level (open question),
 * so ArtVault must not hardcode a vendor or restructure around one. A concrete
 * provider is selected later by replacing the exported instance. This module
 * intentionally collects no identity-document data of its own.
 */

export type IdentityVerificationInput = {
  userId: string;
  email: string;
};

export type IdentityVerificationOutcome = {
  status: "PASSED" | "FAILED";
  providerName: string;
  providerReference: string;
};

export interface IdentityVerificationProvider {
  readonly name: string;
  readonly simulation: boolean;
  verify(input: IdentityVerificationInput): Promise<IdentityVerificationOutcome>;
}

/**
 * Local-only simulation provider used so the Phase 1 status gate can be
 * exercised without inventing an unapproved KYC vendor. It records that the
 * simulation ran; it does not inspect or assert real-world identity evidence.
 */
class LocalSimulationIdentityProvider implements IdentityVerificationProvider {
  readonly name = "local-simulation";
  readonly simulation = true;

  async verify(input: IdentityVerificationInput): Promise<IdentityVerificationOutcome> {
    return {
      status: "PASSED",
      providerName: this.name,
      providerReference: `sim-${input.userId.slice(0, 8)}`,
    };
  }
}

export const identityVerificationProvider: IdentityVerificationProvider = new LocalSimulationIdentityProvider();
