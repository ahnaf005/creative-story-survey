/** Runs a script, printing only the error message and exiting non-zero on failure. */
export function run(main: () => Promise<void>) {
  main().then(
    () => process.exit(0),
    (error: unknown) => {
      // Drizzle wraps the database error, whose message is the useful one.
      const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
      console.error(cause instanceof Error ? cause.message : cause);
      process.exit(1);
    },
  );
}
