// The two thresholds apply to total health and scale with the fifth trial.
export const bossRules = {
  releaseDamage: 250,
  consecutiveLocks: 2,
  lawShield: 60,
  lawGuard: 18,
  dayDamage: 1.5,
  nightDamage: 0.5,
  nightShield: 2,
  mirrorHealth: 5000,
  finalHealth: 2500,
  thirdStageTrial: 12,
} as const
