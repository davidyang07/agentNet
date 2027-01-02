/** What went wrong, in words an operator can act on. Thrown values reach the
 * UI as either a fetch failure (no response at all) or one of lib/api/client's
 * "failed to <do something>: <status>" errors; neither is fit to show. */
export function explainError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  const status = /^failed to .*: (\d{3})$/.exec(message)?.[1];

  if (status === undefined) {
    // fetch() rejects with a TypeError whose text differs by browser. A
    // backend that crashes on a request (its database just went away) also
    // lands here, because that response carries no CORS headers.
    if (err instanceof TypeError) {
      return "No answer from the backend. Check that it and its database are running, then try again.";
    }
    return message;
  }
  if (status === "503") {
    return "Run history needs the database, and it isn't connected. You can still launch, watch and re-test assessments; they just won't be saved.";
  }
  if (status === "404") {
    return "This run is no longer available. Finished runs are only held for a while; look for it under Runs, or launch a new one.";
  }
  if (status === "429") {
    return "Too many assessments are running at once. Wait for one to finish, then try again.";
  }
  if (status === "400" || status === "422") {
    return "The backend rejected this configuration. Check the values in Set up, then try again.";
  }
  if (status === "409") {
    return "The run has already moved on, so that action no longer applies.";
  }
  return "The backend hit an error. Try again, and check its log if this keeps happening.";
}
