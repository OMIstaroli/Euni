/**
 * Turns an error into a message that is safe to show on screen (and put in a URL).
 * Our own validation errors are short plain sentences and are shown as they are.
 * Database and system errors can contain queries and personal data, so they are
 * logged on the server and replaced with a general message.
 */
export function userMessage(e: unknown, fallback = "Something went wrong. Please try again."): string {
  if (!(e instanceof Error)) return fallback;
  const internal =
    "code" in e || // postgres and node system errors carry a code
    /failed query|params:|ECONN|ETIMEDOUT|ENOTFOUND|SMTP|S3/i.test(e.message) ||
    e.message.length > 200;
  if (internal) {
    console.error(e);
    return fallback;
  }
  return e.message;
}
