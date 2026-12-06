// The seeded test user's sign-in, from the run's login variables (never written in the tests).
export function seededUser(): { email: string; password: string } {
  const email = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!email || !password) {
    throw new Error("Set SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD to the seeded test user's sign-in");
  }
  return { email, password };
}
