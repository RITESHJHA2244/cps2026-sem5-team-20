"use client";

import React, { Suspense } from "react";
import { CandidateAuthForm } from "../../../src/components/CandidateAuthForm";

// Public page: a candidate creates an account so they can apply.
export default function CandidateSignupPage() {
  return (
    <Suspense fallback={null}>
      <CandidateAuthForm mode="signup" />
    </Suspense>
  );
}
