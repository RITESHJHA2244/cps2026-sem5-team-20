"use client";

import React, { Suspense } from "react";
import { CandidateAuthForm } from "../../../src/components/CandidateAuthForm";

// Public page: a candidate signs in so they can apply.
export default function CandidateLoginPage() {
  return (
    <Suspense fallback={null}>
      <CandidateAuthForm mode="login" />
    </Suspense>
  );
}
