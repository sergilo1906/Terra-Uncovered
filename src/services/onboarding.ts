// L'estat de benvinguda conviu amb la preferència antiga i amb les còpies que ja tenen historial.
export type WelcomeStep = 'story' | 'location' | 'complete';

export function restoredWelcome(saved: Record<string, string>, hasHistory: boolean): WelcomeStep {
  if (saved.welcomeStage === 'complete' || saved.welcomed === 'true' || hasHistory) return 'complete';
  return saved.welcomeStage === 'location' ? 'location' : 'story';
}
