
export function validateString(value, options = {}) {
  const {
    min = 1,
    max = 12000,
    required = true
  } = options;

  if (typeof value !== "string") {
    if (!required && value == null) return "";
    throw new Error("Expected a text value.");
  }

  const result = value.trim();

  if (required && result.length < min) {
    throw new Error("This field is required.");
  }

  if (result.length > max) {
    throw new Error(`Maximum length is ${max} characters.`);
  }

  return result;
}

export function validateEmail(value) {
  const email = validateString(value, { max: 254 }).toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }

  return email;
}

export function validatePlan(value) {
  if (!["pro", "business"].includes(value)) {
    throw new Error("Invalid subscription plan.");
  }

  return value;
}

export function safeId(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(value)) {
    throw new Error("Invalid resource identifier.");
  }

  return value;
}

export function parseJsonBody(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("A JSON object is required.");
  }

  return value;
}
