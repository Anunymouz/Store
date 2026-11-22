export const LOGIN_ERRORS: Record<string, string> = {
  invalid_phone: "That doesn't look like a Ghana mobile number. Try something like 024 412 3456.",
  rate_limited: "Too many code requests. Please wait a few minutes and try again.",
  invalid: "That code isn't right. Check the SMS and try again.",
  expired: "That code has expired. Go back and request a new one.",
  too_many_attempts: "Too many wrong attempts. Go back and request a new code.",
};
