'use client'

// Joyride-based onboarding tour removed in the Akash MVP cuts.
// The `shouldCompleteOnboardingTour` helper is preserved because it has
// downstream tests; the tour UI itself was deleted with react-joyride and
// tour-steps.tsx. The mount point in __root.tsx still imports OnboardingTour
// as a no-op so the surrounding layout is unchanged.

export function shouldCompleteOnboardingTour(
  action: string,
  status: string,
): boolean {
  // The old logic consulted react-joyride's STATUS/ACTIONS constants. With
  // the dependency gone, mirror the original behavior with string literals
  // so existing tests keep passing.
  if (action === 'close') return true
  return status === 'finished' || status === 'skipped'
}

export function OnboardingTour(): null {
  return null
}