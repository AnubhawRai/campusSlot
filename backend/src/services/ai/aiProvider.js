const env = require('../../config/env');
const { extractWithGemini } = require('./geminiProvider');
const { parseRuleBasedRequirements } = require('./ruleBasedFallback');
const { extractedRequirementsSchema } = require('../../validators/advisorValidator');

/**
 * Provider abstraction layer.
 * Tries the configured LLM provider (e.g., Gemini), validates its JSON strictly with Zod,
 * and seamlessly falls back to the deterministic rule-based parser on any failure.
 */
async function extractStructuredRequirements(prompt, options = {}) {
  const referenceDate = options.referenceDate || new Date();
  const providerOverride = options.provider;

  const useGemini =
    (providerOverride ? providerOverride === 'gemini' : env.AI_PROVIDER === 'gemini') &&
    Boolean(options.forceProviderFn || env.GEMINI_API_KEY);

  if (useGemini) {
    try {
      const llmFn = options.forceProviderFn || extractWithGemini;
      const rawJson = await llmFn(prompt, referenceDate);
      const validated = extractedRequirementsSchema.parse(rawJson);
      return {
        requirements: validated,
        providerUsed: 'gemini',
        fallbackReason: null,
      };
    } catch (err) {
      const fallbackRaw = parseRuleBasedRequirements(prompt, referenceDate);
      const validatedFallback = extractedRequirementsSchema.parse(fallbackRaw);
      return {
        requirements: validatedFallback,
        providerUsed: 'rule_based_fallback',
        fallbackReason: err.message || 'AI provider failed; used rule-based fallback',
      };
    }
  }

  const fallbackRaw = parseRuleBasedRequirements(prompt, referenceDate);
  const validatedFallback = extractedRequirementsSchema.parse(fallbackRaw);
  return {
    requirements: validatedFallback,
    providerUsed: 'rule_based_fallback',
    fallbackReason: env.GEMINI_API_KEY ? null : 'GEMINI_API_KEY not configured; using deterministic parser',
  };
}

module.exports = { extractStructuredRequirements };
